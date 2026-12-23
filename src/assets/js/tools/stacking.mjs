export function probe({ a, b }) {
  const all = [document.documentElement, document.body, ...document.body.querySelectorAll('*')].filter((el) => el.tagName !== 'SCRIPT');
  const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 3).map((c) => `.${c}`).join('');
  const modal = (el) => {
    try {
      return el.matches(':modal, :popover-open');
    } catch {
      return false;
    }
  };
  const nodes = all.map((el, i) => {
    const s = getComputedStyle(el);
    return {
      i,
      label: label(el),
      parent: el.parentElement ? all.indexOf(el.parentElement) : -1,
      parentDisplay: el.parentElement ? getComputedStyle(el.parentElement).display : '',
      position: s.position,
      z: s.zIndex,
      opacity: Number(s.opacity),
      mixBlendMode: s.mixBlendMode,
      transform: s.transform,
      translate: s.translate,
      rotate: s.rotate,
      scale: s.scale,
      filter: s.filter,
      backdropFilter: s.backdropFilter || s.webkitBackdropFilter || 'none',
      perspective: s.perspective,
      clipPath: s.clipPath,
      mask: s.maskImage || s.webkitMaskImage || 'none',
      isolation: s.isolation,
      willChange: s.willChange,
      contain: s.contain,
      containerType: s.containerType || 'normal',
      topLayer: modal(el),
    };
  });
  const pick = (sel) => {
    if (!sel) return { index: -1 };
    try {
      const el = document.querySelector(sel);
      return el ? { index: all.indexOf(el) } : { index: -1, error: `nothing matches ${sel}` };
    } catch {
      return { index: -1, error: `${sel} is not a valid selector` };
    }
  };
  const A = pick(a);
  const B = pick(b);
  let hit = null;
  if (A.index >= 0 && B.index >= 0) {
    const ra = all[A.index].getBoundingClientRect();
    const rb = all[B.index].getBoundingClientRect();
    const x1 = Math.max(ra.left, rb.left), x2 = Math.min(ra.right, rb.right), y1 = Math.max(ra.top, rb.top), y2 = Math.min(ra.bottom, rb.bottom);
    if (x2 - x1 >= 1 && y2 - y1 >= 1) {
      const top = document.elementFromPoint((x1 + x2) / 2, (y1 + y2) / 2);
      hit = top ? (all[A.index].contains(top) ? 'a' : all[B.index].contains(top) ? 'b' : 'other') : null;
    } else hit = 'apart';
  }
  return { nodes, a: A, b: B, hit };
}

const WILL = /\b(transform|translate|rotate|scale|opacity|filter|backdrop-filter|perspective|clip-path|mask|mask-image|isolation|mix-blend-mode|contain)\b/;
const zOf = (n) => (n.z === 'auto' ? 0 : Number(n.z));
const flexItem = (n) => /\b(flex|grid)\b|inline-flex|inline-grid/.test(n.parentDisplay);

export function reasons(n) {
  const r = [];
  if (n.parent === -1) r.push('the root element');
  if ((n.position === 'absolute' || n.position === 'relative') && n.z !== 'auto') r.push(`position: ${n.position} with z-index: ${n.z}`);
  if (n.position === 'fixed' || n.position === 'sticky') r.push(`position: ${n.position}`);
  if (n.position === 'static' && flexItem(n) && n.z !== 'auto') r.push(`a ${/grid/.test(n.parentDisplay) ? 'grid' : 'flex'} item with z-index: ${n.z}`);
  if (n.opacity < 1) r.push(`opacity: ${n.opacity}`);
  if (n.mixBlendMode !== 'normal') r.push(`mix-blend-mode: ${n.mixBlendMode}`);
  for (const k of ['transform', 'translate', 'rotate', 'scale', 'filter', 'perspective', 'clipPath', 'mask']) {
    if (n[k] && n[k] !== 'none') r.push(`${k === 'clipPath' ? 'clip-path' : k === 'mask' ? 'mask-image' : k}: ${n[k]}`);
  }
  if (n.backdropFilter !== 'none') r.push(`backdrop-filter: ${n.backdropFilter}`);
  if (n.isolation === 'isolate') r.push('isolation: isolate');
  if (WILL.test(n.willChange)) r.push(`will-change: ${n.willChange}`);
  if (/\b(layout|paint|strict|content)\b/.test(n.contain)) r.push(`contain: ${n.contain}`);
  if (/size/.test(n.containerType)) r.push(`container-type: ${n.containerType}`);
  if (n.topLayer) r.push('it is in the top layer, as a modal dialog or an open popover');
  return r;
}

export function explainStacking({ nodes, a, b, hit }) {
  const sc = nodes.map((n) => reasons(n).length > 0);
  const ctx = (i) => {
    for (let p = nodes[i].parent; p !== -1; p = nodes[p].parent) if (sc[p]) return p;
    return -1;
  };
  const path = (i) => {
    const out = [];
    for (let p = i; p !== -1; p = nodes[p].parent) if (sc[p] || p === i) out.unshift(p);
    return out;
  };
  const tree = nodes.filter((n, i) => sc[i] || i === a.index || i === b.index).map((n) => ({ i: n.i, label: n.label, z: n.z, context: ctx(n.i), reasons: reasons(n), own: sc[n.i] }));
  const result = { tree, a, b, hit, verdict: null };
  if (a.index < 0 || b.index < 0 || a.index === b.index) return result;

  const pa = path(a.index);
  const pb = path(b.index);
  const inside = (outer, inner) => {
    for (let p = nodes[inner].parent; p !== -1; p = nodes[p].parent) if (p === outer) return true;
    return false;
  };
  if (inside(a.index, b.index) || inside(b.index, a.index)) {
    const outer = inside(a.index, b.index) ? 'a' : 'b';
    return { ...result, verdict: { top: outer === 'a' ? 'b' : 'a', inside: outer } };
  }
  const inTop = (i) => {
    for (let p = i; p !== -1; p = nodes[p].parent) if (nodes[p].topLayer) return p;
    return -1;
  };
  const ta = inTop(a.index);
  const tb = inTop(b.index);
  if ((ta === -1) !== (tb === -1)) return { ...result, verdict: { top: ta !== -1 ? 'a' : 'b', topLayer: nodes[ta !== -1 ? ta : tb].label } };
  let k = 0;
  while (k < pa.length && k < pb.length && pa[k] === pb[k] && pa[k] !== a.index && pa[k] !== b.index) k++;
  const common = pa[k - 1];
  const rep = (p, end) => {
    const r = p[k];
    if (sc[r] || r !== end || nodes[end].position !== 'static') return r;
    for (let q = nodes[end].parent; q !== common; q = nodes[q].parent) if (nodes[q].position !== 'static') return q;
    return end;
  };
  const layer = (i) => {
    const n = nodes[i];
    const placed = sc[i] || n.position !== 'static';
    if (!placed) return { rank: 1, z: 0, text: 'not positioned, so it paints with the normal flow, below anything positioned' };
    const z = n.position === 'static' && !flexItem(n) ? 0 : zOf(n);
    if (z < 0) return { rank: 0, z, text: `z-index: ${z}, below the normal flow` };
    if (z === 0) return { rank: 2, z, text: n.z === 'auto' ? 'z-index: auto, which ranks as 0' : 'z-index: 0' };
    return { rank: 3, z, text: `z-index: ${z}` };
  };
  const ra = rep(pa, a.index);
  const rb = rep(pb, b.index);
  const la = layer(ra);
  const lb = layer(rb);
  const order = la.rank - lb.rank || la.z - lb.z || ra - rb;
  return {
    ...result,
    verdict: {
      top: order > 0 ? 'a' : 'b',
      context: { i: common, label: nodes[common].label },
      a: { i: ra, label: nodes[ra].label, ...la, self: ra === a.index },
      b: { i: rb, label: nodes[rb].label, ...lb, self: rb === b.index },
      tie: la.rank === lb.rank && la.z === lb.z,
    },
  };
}
