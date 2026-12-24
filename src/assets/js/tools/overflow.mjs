export function probe(opts) {
  const refs = opts?.refs === true;
  const vw = document.documentElement.clientWidth;
  const all = [document.body, ...document.body.querySelectorAll('*')].filter((el) => el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE');
  const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 3).map((c) => `.${c}`).join('');
  const path = (el) => {
    const out = [];
    for (let p = el; p && p !== document.body && out.length < 4; p = p.parentElement) out.unshift(label(p));
    return out.join(' > ');
  };
  const contained = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true;
    return false;
  };
  const past = (el) => {
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.round(Math.max(r.right - vw, -r.left)));
  };
  const text = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ');
  const over = [];
  const cut = [];
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    const s = getComputedStyle(el);
    const own = text(el);
    const spill = s.overflowX === 'visible' && own.trim() && el.scrollWidth > el.clientWidth + 1 ? Math.round(r.left + el.scrollWidth - vw) : 0;
    if (el !== document.body && !contained(el) && (past(el) > 0 || spill > 0)) {
      const p = el.parentElement;
      const prev = el.previousElementSibling;
      const ps = getComputedStyle(p);
      over.push({
        label: label(el),
        path: path(el),
        tag: el.tagName.toLowerCase(),
        past: Math.max(past(el), spill),
        spill: spill > past(el),
        prevPast: prev ? past(prev) : 0,
        width: Math.round(r.width),
        parentPast: p === document.body ? 0 : past(p),
        parentWidth: Math.round(p.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight)),
        parentDisplay: ps.display,
        position: s.position,
        whiteSpace: s.whiteSpace,
        overflowWrap: s.overflowWrap,
        wordBreak: s.wordBreak,
        minWidth: s.minWidth,
        maxWidth: s.maxWidth,
        transform: s.transform,
        margin: [s.marginLeft, s.marginRight].map(parseFloat),
        longest: Math.max(0, ...own.split(/\s+/).map((w) => w.length)),
        ...(refs && { el }),
      });
    }
    if (['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== 'ellipsis' && own.trim()) {
      cut.push({ label: label(el), path: path(el), hidden: el.scrollWidth - el.clientWidth });
    }
  }
  return { vw, scroll: Math.max(0, document.documentElement.scrollWidth - vw), over, cut };
}

export const CAUSES = [
  ['pushed', (n) => n.prevPast > 0 && n.width <= n.parentWidth && !n.spill],
  ['flex', (n) => /flex/.test(n.parentDisplay) && n.minWidth === 'auto'],
  ['grid', (n) => /grid/.test(n.parentDisplay)],
  ['media', (n) => /^(img|video|canvas|svg|iframe|picture)$/.test(n.tag) && n.maxWidth === 'none'],
  ['nowrap', (n) => /^(nowrap|pre)$/.test(n.whiteSpace)],
  ['word', (n) => n.longest >= 20 && n.overflowWrap === 'normal' && !/break-all|break-word/.test(n.wordBreak) && !/^(nowrap|pre)$/.test(n.whiteSpace)],
  ['positioned', (n) => n.position === 'absolute' || n.position === 'fixed'],
  ['moved', (n) => n.transform !== 'none' || n.margin.some((m) => m < 0)],
];

export function explainOverflow({ vw, scroll, over, cut }) {
  const culprits = over
    .filter((n) => n.parentPast === 0 || n.parentPast < n.past)
    .map((n) => {
      const hit = CAUSES.filter(([, test]) => test(n)).map(([id]) => id);
      const causes = hit.includes('pushed') ? ['pushed'] : hit;
      return { ...n, causes: causes.length ? causes : [n.width > n.parentWidth ? 'wide' : 'unknown'] };
    })
    .sort((a, b) => (a.causes[0] === 'pushed') - (b.causes[0] === 'pushed') || b.past - a.past);
  return { vw, scroll, culprits, cut };
}
