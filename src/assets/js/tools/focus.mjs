// Serialized into the frame too, so it must be self-contained.
export function tabOrder(facts) {
  const can = facts.map((f) => f.focusable && (f.tabindex === null ? f.native || f.scroller : f.tabindex >= 0));
  const isIn = (i, outer) => {
    for (let p = facts[i].parent; p !== -1; p = facts[p].parent) if (p === outer) return true;
    return false;
  };
  facts.forEach((f, i) => {
    if (can[i] && f.scroller && f.tabindex === null && facts.some((g, j) => j !== i && can[j] && isIn(j, i))) can[i] = false;
  });
  // One stop per radio group: the checked one, else the first.
  const groups = new Map();
  facts.forEach((f, i) => {
    if (can[i] && f.radio) groups.set(f.radio, [...(groups.get(f.radio) || []), i]);
  });
  for (const members of groups.values()) {
    const keep = members.find((i) => facts[i].checked) ?? members[0];
    for (const i of members) if (i !== keep) can[i] = false;
  }
  const stops = facts.map((f, i) => i).filter((i) => can[i]);
  const positive = stops.filter((i) => facts[i].tabindex > 0).sort((a, b) => facts[a].tabindex - facts[b].tabindex || a - b);
  return [...positive, ...stops.filter((i) => !(facts[i].tabindex > 0))];
}

export function probe({ colors = {}, max = 3000 } = {}) {
  const order = window.__tabOrder;
  const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 3).map((c) => `.${c}`).join('');
  const path = (el) => {
    const out = [];
    for (let p = el; p && p !== document.body && out.length < 4; p = p.parentElement) out.unshift(label(p));
    return out.join(' > ');
  };
  const flat = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const short = (t) => (t.length > 80 ? `${t.slice(0, 79)}…` : t);
  // HTML's rules for parsing integers; browsers treat values past 32 bits as invalid.
  const parseInt10 = (raw) => {
    if (raw === null) return null;
    const m = /^[\t\n\f\r ]*([-+]?)(\d+)/.exec(raw);
    const n = m ? (m[1] === '-' ? -1 : 1) * Number(m[2]) : NaN;
    return Number.isNaN(n) || n > 2147483647 || n < -2147483648 ? null : n;
  };
  const all = [...document.body.querySelectorAll('*')].filter((el) => !/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName)).slice(0, max);
  const index = new Map(all.map((el, i) => [el, i]));
  const NATIVE = 'a[href], button, input:not([type=hidden]), select, textarea, audio[controls], video[controls]';
  const why = (el) => {
    if (el.closest('[inert]')) return 'inert';
    if (el.matches(':disabled')) return 'disabled';
    const open = el.closest('details:not([open])');
    if (open && !(el.tagName === 'SUMMARY' && el.parentElement === open && open.querySelector(':scope > summary') === el) && !el.closest('details:not([open]) > summary')) return 'closed-details';
    for (let p = el; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none') return p.hasAttribute('hidden') ? 'hidden' : 'display-none';
    }
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.visibility === 'collapse') return 'visibility';
    if (el.checkVisibility && !el.checkVisibility({ contentVisibilityAuto: false })) return 'not-rendered';
    return '';
  };
  const facts = all.map((el, i) => {
    const raw = el.getAttribute('tabindex');
    const tag = el.tagName.toLowerCase();
    const summary = tag === 'summary' && el.parentElement?.tagName === 'DETAILS' && el.parentElement.querySelector(':scope > summary') === el;
    const host = el.isContentEditable && !(el.parentElement && el.parentElement.isContentEditable);
    const native = el.matches(NATIVE) || summary || host;
    const s = getComputedStyle(el);
    const scrolls = /(auto|scroll)/.test(`${s.overflowX} ${s.overflowY}`) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    const reason = native || raw !== null || scrolls ? why(el) : '';
    return {
      i,
      parent: el.parentElement && index.has(el.parentElement) ? index.get(el.parentElement) : -1,
      label: label(el),
      path: path(el),
      tag,
      text: short(flat(el.innerText || el.getAttribute('aria-label') || (el.labels && el.labels[0] ? el.labels[0].innerText : '') || el.getAttribute('alt') || el.getAttribute('placeholder') || el.getAttribute('title') || (tag === 'input' && !/^(checkbox|radio)$/.test(el.type) ? el.value : ''))),
      tabindexRaw: raw,
      tabindex: parseInt10(raw),
      native,
      focusable: (native || raw !== null || scrolls) && !reason,
      reason,
      scroller: scrolls,
      radio: tag === 'input' && el.type === 'radio' && el.name ? `${el.form ? index.get(el.form) : 'doc'}\u0000${el.name}` : null,
      checked: Boolean(el.checked),
      ariaHidden: el.closest('[aria-hidden="true"]') ? label(el.closest('[aria-hidden="true"]')) : null,
      dir: s.direction,
    };
  });
  const stops = order(facts);

  // :focus cannot be triggered here, so each rule gets an attribute twin.
  const MARK = 'data-casebook-focus';
  const added = [];
  const twin = (list, owner) => {
    for (let k = list.length - 1; k >= 0; k--) {
      const r = list[k];
      if (r.cssRules && r.cssRules.length) twin(r.cssRules, r);
      if (!(r instanceof CSSStyleRule) || !/:focus/.test(r.selectorText)) continue;
      const sel = r.selectorText.replace(/:focus-within\b/g, `:has([${MARK}])`).replace(/:focus(-visible)?(?![\w-])/g, `[${MARK}]`);
      try {
        owner.insertRule(`${sel} { ${r.style.cssText} }`, k + 1);
        added.push([owner, owner.cssRules[k + 1]]);
      } catch {}
    }
  };
  for (const sheet of document.styleSheets) {
    try {
      twin(sheet.cssRules, sheet);
    } catch {}
  }
  const ring = (el) => {
    if (!el) return '';
    const s = getComputedStyle(el);
    return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderTopColor, s.backgroundColor].join('|');
  };
  const docW = document.documentElement.scrollWidth;
  const docH = document.documentElement.scrollHeight;
  const seen = stops.map((i) => {
    const el = all[i];
    const after = el.nextElementSibling;
    const before = ring(after);
    el.setAttribute(MARK, '');
    const r = el.getBoundingClientRect();
    const box = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
    let faded = false;
    let clipped = '';
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (Number(s.opacity) === 0) faded = true;
      if (/inset\(\s*(50|100)%/.test(s.clipPath)) clipped = label(p);
      if (p !== el && /(hidden|clip)/.test(`${s.overflowX} ${s.overflowY}`)) {
        const q = p.getBoundingClientRect();
        if (r.right <= q.left || r.left >= q.right || r.bottom <= q.top || r.top >= q.bottom) clipped = label(p);
      }
    }
    const tiny = Math.min(box.w, box.h) < 2;
    const off = box.x + box.w <= 0 || box.y + box.h <= 0 || box.x >= docW || box.y >= docH;
    const standIn = (tiny || off || faded || Boolean(clipped)) && after && ring(after) !== before;
    el.removeAttribute(MARK);
    return { i, box, tiny, off, faded, clipped, standIn: Boolean(standIn), standInLabel: standIn ? label(after) : '' };
  });
  for (const [owner, rule] of added.reverse()) {
    const k = [...owner.cssRules].indexOf(rule);
    if (k >= 0) owner.deleteRule(k);
  }

  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none';
  seen.forEach((m, n) => {
    const x = Math.max(0, Math.min(m.box.x, docW - 24));
    const y = Math.max(0, Math.min(m.box.y, docH - 20));
    const lost = m.tiny || m.off || m.faded || m.clipped;
    const frame = document.createElement('div');
    frame.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${Math.max(m.box.w, 4)}px;height:${Math.max(m.box.h, 4)}px;box-sizing:border-box;border:2px ${lost ? 'dashed' : 'solid'} ${colors.fill};border-radius:3px`;
    const badge = document.createElement('span');
    badge.textContent = String(n + 1);
    badge.style.cssText = `position:absolute;left:${x}px;top:${Math.max(0, y - 10)}px;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:10px;font:700 12px/20px system-ui,sans-serif;text-align:center;color:${colors.text};background:${colors.fill};box-shadow:0 0 0 2px ${colors.text}`;
    layer.append(frame, badge);
  });
  document.documentElement.append(layer);
  return { facts, stops, seen, total: document.body.querySelectorAll('*').length, capped: all.length >= max };
}

// Same line: boxes share half the shorter one's height.
export function jumps(seen, dirs) {
  const out = [];
  const shown = seen.filter((m) => !(m.tiny || m.off || m.faded || m.clipped));
  for (let k = 1; k < shown.length; k++) {
    const a = shown[k - 1].box;
    const b = shown[k].box;
    const rtl = dirs[shown[k].i] === 'rtl';
    const overlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    const sameLine = overlap >= 0.5 * Math.min(a.h, b.h);
    let way = '';
    if (sameLine) {
      if (rtl ? b.x >= a.x + a.w - 4 : b.x + b.w <= a.x + 4) way = rtl ? 'right' : 'left';
    } else if (b.y + b.h <= a.y + 4 && (rtl ? b.x + b.w >= a.x : b.x <= a.x + a.w)) way = 'up';
    if (way) out.push({ from: shown[k - 1].i, to: shown[k].i, way });
  }
  return out;
}

export function explainFocus({ facts, stops, seen }) {
  const at = new Map(seen.map((m) => [m.i, m]));
  const list = stops.map((i, n) => ({ n: n + 1, ...facts[i], ...at.get(i), findings: [] }));
  const byI = new Map(list.map((s) => [s.i, s]));
  const found = {};
  const add = (id, s) => {
    (found[id] ||= []).push(s.i);
    s.findings.push(id);
  };
  for (const s of list) {
    if (s.tabindex > 0) add('positive', s);
    if ((s.tiny || s.off || s.faded || s.clipped) && !s.standIn) add('hidden-focus', s);
    if (s.ariaHidden) add('aria-hidden', s);
    if (s.scroller && s.tabindex === null && !s.native) add('scroller', s);
  }
  const moves = jumps(seen, facts.map((f) => f.dir));
  for (const m of moves) byI.get(m.to).findings.push('jump');
  if (moves.length) found.jump = moves;
  const stop = new Set(stops);
  const shut = facts.filter((f) => f.scroller && f.tabindex !== null && f.tabindex < 0 && !facts.some((g) => stop.has(g.i) && inside(facts, g.i, f.i)));
  if (shut.length) found['scroller-shut'] = shut.map((f) => f.i);
  const skipped = facts
    .filter((f) => !stop.has(f.i) && (f.native || f.tabindexRaw !== null))
    .map((f) => ({ ...f, why: f.reason || (f.tabindex !== null && f.tabindex < 0 ? 'negative' : f.radio ? 'radio' : f.tabindex === null && !f.native ? 'no-tabindex' : 'other') }));
  return { stops: list, found, moves, skipped, standIns: list.filter((s) => s.standIn) };
}

function inside(facts, i, outer) {
  for (let p = facts[i].parent; p !== -1; p = facts[p].parent) if (p === outer) return true;
  return false;
}

export const ORDER = ['positive', 'jump', 'hidden-focus', 'aria-hidden', 'scroller', 'scroller-shut'];
