/** Runs inside the page. Returns what a person would call broken at this size. */
// except: [{ selector, reason }]; only their own clipping is excused.
function layoutAudit({ width, touch, except = [] }) {
  const out = new Set();
  const name = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList[0] ? '.' + el.classList[0] : ''} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32)}"`;
  const excused = (el) => except.some((x) => el.matches(x.selector));
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  // What scrolls or ends in an ellipsis on purpose only counts as far as its own box.
  const boxes = (el) => {
    const found = [];
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/auto|scroll/.test(cs.overflowX + cs.overflowY) || cs.textOverflow === 'ellipsis' || excused(p)) found.push(p.getBoundingClientRect());
    }
    return found;
  };
  const hiddenText = (el) => el.closest('.vh, .visually-hidden, .sr-only, .skip-link, [inert], [aria-hidden="true"]');
  const pinned = (el) => { for (let p = el; p; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true; return false; };

  const doc = document.documentElement.scrollWidth;
  if (doc > width) out.add(`page scrolls sideways: ${doc}px on ${width}px`);

  const all = [], lines = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode, el = node.parentElement;
    if (!node.data.trim() || el.closest('script, style, noscript, svg, dialog:not([open])') || hiddenText(el) || !shown(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const limits = boxes(el), fixed = pinned(el);
    // Words broken into a column of single letters fit, and cannot be read.
    if (el.clientWidth && node.data.trim().length > 12 && range.getClientRects().length > node.data.trim().length / 3) out.add(`one or two letters per line: ${name(el)}`);
    for (const q of range.getClientRects()) {
      const r = limits.reduce((a, b) => new DOMRect(Math.max(a.left, b.left), Math.max(a.top, b.top), Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)), Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))), q);
      if (r.width < 2 || r.height < 2) continue;
      if ((r.right > width + 1.5 || r.left < -1.5)) out.add(`text past the edge: ${name(el)} ${Math.round(r.left)} to ${Math.round(r.right)}`);
      // Line boxes carry empty space above and below the letters.
      if (fixed && (r.bottom > innerHeight + 2 || r.top < -2)) out.add(`fixed text off the screen: ${name(el)}`);
      const line = { el, fixed, l: r.left + 1, r: r.right - 1, t: r.top + r.height * 0.28, b: r.bottom - r.height * 0.28 };
      all.push(line);
      if (!fixed) lines.push(line);
    }
  }
  lines.sort((a, b) => a.t - b.t);
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length && lines[j].t < lines[i].b; j++) {
      const a = lines[i], b = lines[j];
      if (a.el !== b.el && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 3 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) out.add(`text on text: ${name(a.el)} and ${name(b.el)}`);
    }
  }

  const pen = document.createElement('canvas').getContext('2d');
  for (const el of document.querySelectorAll('input[placeholder]')) {
    const cs = getComputedStyle(el);
    pen.font = `${getComputedStyle(el, '::placeholder').fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    // An input's clientWidth already leaves out its padding in Chromium.
    const room = el.getBoundingClientRect().width - ['borderLeftWidth', 'borderRightWidth', 'paddingLeft', 'paddingRight'].reduce((s, k) => s + parseFloat(cs[k]), 0);
    if (el.clientWidth && !el.closest('dialog:not([open])') && pen.measureText(el.placeholder).width > room + 1) out.add(`hint cut short: ${el.placeholder}`);
  }

  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (!/hidden|clip/.test(cs.overflowX + cs.overflowY) || excused(el) || el.clientWidth < 3 || !el.textContent.trim() || hiddenText(el) || !shown(el) || cs.clipPath !== 'none') continue;
    const box = el.getBoundingClientRect();
    const held = pinned(el);
    if (all.some((r) => el.contains(r.el) && (held || !r.fixed) && (r.r > box.right + 2 || r.l < box.left - 2 || r.b > box.bottom + 2 || r.t < box.top - 2))) out.add(`cut off: ${name(el)}`);
  }

  if (touch) {
    for (const el of document.querySelectorAll('a[href], button, summary, select, textarea, input:not([type=hidden]), [role=switch]')) {
      const box = el.matches('input[type=radio], input[type=checkbox]') ? el.closest('label') || el : el;
      if (hiddenText(el) || el.closest('dialog:not([open])') || !shown(box) || box.matches('.vh')) continue;
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      // A link inside a sentence is as tall as its line (WCAG 2.5.8 leaves those out).
      const around = box.parentElement.textContent.trim().length - box.textContent.trim().length;
      if (/^inline/.test(getComputedStyle(box).display) && around > 12) continue;
      const pad = parseFloat(getComputedStyle(box, '::after').height) || 0;
      if (Math.max(r.height, pad) < 43.5) out.add(`small target: ${name(box)} ${Math.round(r.width)} by ${Math.round(r.height)}`);
      if (el.matches('input:not([type=radio], [type=checkbox], [type=range]), textarea, select') && parseFloat(getComputedStyle(el).fontSize) < 16) out.add(`iOS zooms into ${name(el)}`);
    }
  }
  return [...out];
}

module.exports = { layoutAudit };
