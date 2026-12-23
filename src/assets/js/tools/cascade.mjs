// Serialized into the frame too, so it must be self-contained.
export function splitList(text) {
  const out = [];
  let depth = 0;
  let start = 0;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? text.length : end + 1;
    } else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      out.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
}

export function probe({ target }) {
  const split = window.__splitList;
  const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 3).map((c) => `.${c}`).join('');
  let el = null;
  let error = '';
  if (target) {
    try {
      el = document.querySelector(target);
      if (!el) error = `nothing matches ${target}`;
    } catch {
      error = `${target} is not a valid selector`;
    }
  }
  const scratch = document.createElement('div').style;
  const longhands = (prop, value) => {
    if (prop.startsWith('--')) return [prop];
    scratch.cssText = '';
    scratch.setProperty(prop, value);
    const out = [...scratch];
    return out.length ? out : [prop];
  };
  const written = (style) => {
    const out = [];
    let depth = 0;
    let quote = '';
    let start = 0;
    const text = style.cssText;
    for (let i = 0; i <= text.length; i++) {
      const ch = text[i];
      if (ch === '\\') { i++; continue; }
      if (quote) { if (ch === quote) quote = ''; continue; }
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ';' && depth === 0) || i === text.length) {
        const part = text.slice(start, i).trim();
        start = i + 1;
        const colon = part.indexOf(':');
        if (colon < 1) continue;
        const prop = part.slice(0, colon).trim();
        let value = part.slice(colon + 1).trim();
        const important = /!\s*important$/i.test(value);
        if (important) value = value.replace(/\s*!\s*important$/i, '');
        const lh = longhands(prop, value);
        out.push({ prop, value, important, longhands: lh, values: Object.fromEntries(lh.map((l) => [l, style.getPropertyValue(l)])) });
      }
    }
    // A longhand after its shorthand in one rule belongs to the later.
    const owner = new Map();
    out.forEach((d, k) => d.longhands.forEach((l) => owner.set(l, k)));
    return out.map((d, k) => ({ ...d, longhands: d.longhands.filter((l) => owner.get(l) === k) })).filter((d) => d.longhands.length);
  };
  const rules = [];
  const layers = [];
  const skipped = [];
  let anon = 0;
  let order = 0;
  const has = (name) => typeof window[name] === 'function';
  const walk = (list, ctx) => {
    for (const rule of list) {
      if (rule instanceof CSSStyleRule) {
        const id = rules.length;
        const complexes = split(rule.selectorText);
        const abs = ctx.parentAbs
          ? complexes.map((c) => (c.includes('&') ? c.split('&').join(`:is(${ctx.parentAbs.join(', ')})`) : `:is(${ctx.parentAbs.join(', ')}) ${c}`))
          : complexes;
        const matched = abs.map((s) => {
          try {
            return Boolean(el && el.matches(s));
          } catch {
            return false;
          }
        });
        rules.push({ id, selector: rule.selectorText, complexes, parent: ctx.parent, decl: false, layer: ctx.layer, conditions: ctx.conds, matched, order: order++, decls: written(rule.style) });
        if (rule.cssRules && rule.cssRules.length) walk(rule.cssRules, { ...ctx, parent: id, parentAbs: abs });
      } else if (has('CSSNestedDeclarations') && rule instanceof CSSNestedDeclarations) {
        rules.push({ id: rules.length, selector: '&', complexes: [], parent: ctx.parent, decl: true, layer: ctx.layer, conditions: ctx.conds, matched: [], order: order++, decls: written(rule.style) });
      } else if (has('CSSLayerBlockRule') && rule instanceof CSSLayerBlockRule) {
        const path = [...ctx.layer, ...(rule.name ? rule.name.split('.') : [`\u0000${++anon}`])];
        layers.push({ path, live: ctx.live });
        walk(rule.cssRules, { ...ctx, layer: path });
      } else if (has('CSSLayerStatementRule') && rule instanceof CSSLayerStatementRule) {
        for (const n of rule.nameList) layers.push({ path: [...ctx.layer, ...n.split('.')], live: ctx.live });
      } else if (rule instanceof CSSImportRule) {
        if (rule.layerName != null) layers.push({ path: [...ctx.layer, ...(rule.layerName ? rule.layerName.split('.') : [`\u0000${++anon}`])], live: ctx.live });
        skipped.push(`@import ${rule.href}`);
      } else if (rule instanceof CSSMediaRule) {
        const ok = matchMedia(rule.media.mediaText).matches;
        walk(rule.cssRules, { ...ctx, live: ctx.live && ok, conds: [...ctx.conds, { kind: '@media', text: rule.media.mediaText, ok }] });
      } else if (rule instanceof CSSSupportsRule) {
        const ok = CSS.supports(rule.conditionText);
        walk(rule.cssRules, { ...ctx, live: ctx.live && ok, conds: [...ctx.conds, { kind: '@supports', text: rule.conditionText, ok }] });
      } else if (has('CSSContainerRule') && rule instanceof CSSContainerRule) {
        walk(rule.cssRules, { ...ctx, conds: [...ctx.conds, { kind: '@container', text: rule.conditionText, ok: null }] });
      } else if (has('CSSScopeRule') && rule instanceof CSSScopeRule) {
        walk(rule.cssRules, { ...ctx, conds: [...ctx.conds, { kind: '@scope', text: [rule.start, rule.end].filter(Boolean).join(' to '), ok: null }] });
      } else if (has('CSSStartingStyleRule') && rule instanceof CSSStartingStyleRule) {
        skipped.push('@starting-style');
      } else if (rule.cssRules) walk(rule.cssRules, ctx);
    }
  };
  for (const sheet of document.styleSheets) {
    try {
      walk(sheet.cssRules, { parent: null, parentAbs: null, layer: [], conds: [], live: true });
    } catch {
      skipped.push('a style sheet the frame could not read');
    }
  }
  const out = { target: { found: Boolean(el), label: el ? label(el) : '', error }, rules, layers, skipped, attr: null, computed: {}, resolved: {}, animated: [] };
  if (!el) return out;
  out.attr = el.style.length ? { decls: written(el.style) } : null;
  const props = new Set();
  const cands = [];
  for (const r of rules) {
    const matched = r.decl ? rules[r.parent].matched : r.matched;
    if (matched.some(Boolean)) r.decls.forEach((d, k) => cands.push([`${r.id}:${k}`, d]));
  }
  if (out.attr) out.attr.decls.forEach((d, k) => cands.push([`attr:${k}`, d]));
  const family = (l) => {
    const m = /^(margin|padding|border|inset|scroll-margin|scroll-padding)-(block|inline)-(start|end)(-width|-style|-color)?$/.exec(l);
    if (m) return ['top', 'right', 'bottom', 'left'].map((side) => (m[1] === 'inset' ? side : `${m[1]}-${side}${m[4] || ''}`));
    const z = /^(min-|max-)?(block|inline)-size$/.exec(l);
    return z ? [`${z[1] || ''}width`, `${z[1] || ''}height`] : [];
  };
  const reads = (d) => [...new Set([...d.longhands, ...d.longhands.flatMap(family)])];
  for (const [, d] of cands) reads(d).forEach((l) => props.add(l));
  const cs = getComputedStyle(el);
  out.writingMode = cs.writingMode;
  out.direction = cs.direction;
  for (const p of props) out.computed[p] = cs.getPropertyValue(p);
  for (const a of el.getAnimations ? el.getAnimations() : []) {
    if (a.transitionProperty) out.animated.push(a.transitionProperty);
    else for (const f of a.effect?.getKeyframes?.() || []) for (const k of Object.keys(f)) if (!['offset', 'easing', 'composite', 'computedOffset'].includes(k)) out.animated.push(k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`));
  }
  // Each declaration alone as inline !important shows its own computed value.
  const had = el.getAttribute('style');
  for (const [key, d] of cands) {
    if (/^(revert|revert-layer)$/i.test(d.value)) continue;
    el.setAttribute('style', `${had ? `${had};` : ''}transition: none !important; ${d.prop}: ${d.value} !important`);
    const now = getComputedStyle(el);
    out.resolved[key] = Object.fromEntries(reads(d).map((l) => [l, now.getPropertyValue(l)]));
  }
  if (had === null) el.removeAttribute('style');
  else el.setAttribute('style', had);
  return out;
}

const LEGACY_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);
const TAKE_MAX = new Set(['is', 'matches', 'not', 'has']);
const NTH_OF = new Set(['nth-child', 'nth-last-child']);
const PLUS_ARG = new Set(['host', 'host-context']);
const ZERO = [0, 0, 0];

export const add = (x, y) => [x[0] + y[0], x[1] + y[1], x[2] + y[2]];
export const compare = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
const most = (list) => list.reduce((m, s) => (compare(s, m) > 0 ? s : m), ZERO);

function identEnd(s, i) {
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') {
      const hex = /^[0-9a-fA-F]{1,6}\s?/.exec(s.slice(i + 1));
      i += hex ? 1 + hex[0].length : 2;
    } else if (/[\w-]/.test(ch) || ch.charCodeAt(0) >= 0x80) i++;
    else break;
  }
  return i;
}

function closeParen(s, i) {
  let depth = 0;
  let quote = '';
  for (; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return s.length - 1;
}

function ofList(arg) {
  const m = /(?:^|\s)of\s/i.exec(arg);
  return m ? arg.slice(m.index + m[0].length) : '';
}

const listMost = (text, amp) => most(splitList(text).map((c) => specificity(c, amp).value));

// Selectors 4 §15; & counts as its parent's largest, per CSS Nesting.
export function specificity(selector, amp = ZERO) {
  const s = selector.trim();
  const parts = [];
  let value = ZERO;
  const count = (text, v, note) => {
    value = add(value, v);
    parts.push({ text, value: v, note });
  };
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2);
      i = end < 0 ? s.length : end + 2;
    } else if (ch === '#') {
      const end = identEnd(s, i + 1);
      count(s.slice(i, end), [1, 0, 0], 'id');
      i = end;
    } else if (ch === '.') {
      const end = identEnd(s, i + 1);
      count(s.slice(i, end), [0, 1, 0], 'class');
      i = end;
    } else if (ch === '[') {
      const end = closeParen(s, i);
      count(s.slice(i, end + 1), [0, 1, 0], 'attribute');
      i = end + 1;
    } else if (ch === '&') {
      count('&', amp, 'nesting');
      i++;
    } else if (ch === '*') {
      i++;
      if (s[i] === '|') i++;
    } else if (ch === '|') {
      i++;
    } else if (ch === ':') {
      const element = s[i + 1] === ':';
      const nameStart = i + (element ? 2 : 1);
      const nameEnd = identEnd(s, nameStart);
      const name = s.slice(nameStart, nameEnd).toLowerCase();
      let end = nameEnd;
      let arg = null;
      if (s[nameEnd] === '(') {
        end = closeParen(s, nameEnd) + 1;
        arg = s.slice(nameEnd + 1, end - 1);
      }
      const text = s.slice(i, end);
      if (element) {
        count(text, name === 'slotted' && arg ? add([0, 0, 1], listMost(arg, amp)) : [0, 0, 1], 'pseudo-element');
      } else if (LEGACY_ELEMENTS.has(name)) count(text, [0, 0, 1], 'pseudo-element');
      else if (arg !== null && TAKE_MAX.has(name)) count(text, listMost(arg, amp), 'most specific argument');
      else if (arg !== null && name === 'where') count(text, ZERO, 'where');
      else if (arg !== null && NTH_OF.has(name)) count(text, add([0, 1, 0], ofList(arg) ? listMost(ofList(arg), amp) : ZERO), 'pseudo-class');
      else if (arg !== null && PLUS_ARG.has(name)) count(text, add([0, 1, 0], listMost(arg, amp)), 'pseudo-class');
      else count(text, [0, 1, 0], 'pseudo-class');
      i = end;
    } else if (/[A-Za-z_\\-]/.test(ch) || ch.charCodeAt(0) >= 0x80) {
      const end = identEnd(s, i);
      if (s[end] === '|' && s[end + 1] !== '|') i = end + 1;
      else {
        count(s.slice(i, end), [0, 0, 1], 'type');
        i = end;
      }
    } else i++;
  }
  return { value, parts };
}

const SIDES = {
  'horizontal-tb': { block: ['top', 'bottom'], inline: ['left', 'right'] },
  'vertical-rl': { block: ['right', 'left'], inline: ['top', 'bottom'] },
  'vertical-lr': { block: ['left', 'right'], inline: ['top', 'bottom'] },
  'sideways-rl': { block: ['right', 'left'], inline: ['top', 'bottom'] },
  'sideways-lr': { block: ['left', 'right'], inline: ['bottom', 'top'] },
};

// CSS Logical 1 §4: logical and physical twins cascade as one.
export function twin(prop, wm = 'horizontal-tb', dir = 'ltr') {
  const m = /^(margin|padding|border|inset|scroll-margin|scroll-padding)-(block|inline)-(start|end)(-width|-style|-color)?$/.exec(prop);
  if (m) {
    let [start, end] = (SIDES[wm] || SIDES['horizontal-tb'])[m[2]];
    if (m[2] === 'inline' && dir === 'rtl') [start, end] = [end, start];
    const side = m[3] === 'start' ? start : end;
    return m[1] === 'inset' ? side : `${m[1]}-${side}${m[4] || ''}`;
  }
  const z = /^(min-|max-)?(block|inline)-size$/.exec(prop);
  if (!z) return null;
  const across = (z[2] === 'inline') === (!wm || wm === 'horizontal-tb');
  return `${z[1] || ''}${across ? 'width' : 'height'}`;
}

export const format = (v) => `(${v[0]}, ${v[1]}, ${v[2]})`;

export function layerOrder(events) {
  const root = { kids: new Map() };
  for (const { path, live } of events) {
    if (!live) continue;
    let node = root;
    for (const seg of path) {
      if (!node.kids.has(seg)) node.kids.set(seg, { kids: new Map() });
      node = node.kids.get(seg);
    }
  }
  const order = [];
  const flat = (node, path) => {
    for (const [seg, kid] of node.kids) flat(kid, [...path, seg]);
    order.push(path.join('.'));
  };
  flat(root, []);
  return order;
}

export const layerName = (key) => (key === '' ? null : key.split('.').map((seg) => (seg.startsWith('\u0000') ? `anonymous layer ${seg.slice(1)}` : seg)).join('.'));

// Cascade 5 §6.1 sort order.
export function decide(x, y) {
  if (x.important !== y.important) return { wins: x.important, step: 'importance' };
  if (x.attr !== y.attr) return { wins: x.attr, step: 'attribute' };
  if (x.layer !== y.layer) return { wins: x.important ? x.layer < y.layer : x.layer > y.layer, step: 'layer' };
  const c = compare(x.spec, y.spec);
  if (c) return { wins: c > 0, step: 'specificity' };
  return { wins: x.order > y.order, step: 'order' };
}

function ruleSpecs(rules) {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const memo = new Map();
  const of = (r) => {
    if (memo.has(r.id)) return memo.get(r.id);
    const own = r.decl ? of(byId.get(r.parent)) : null;
    const amp = r.parent != null && !r.decl ? most(of(byId.get(r.parent)).map((x) => x.value)) : ZERO;
    const out = own || r.complexes.map((c) => {
      const implied = r.parent != null && !c.includes('&');
      const sp = specificity(implied ? `& ${c}` : c, amp);
      return { text: c, ...sp };
    });
    memo.set(r.id, out);
    return out;
  };
  return of;
}

export function explainCascade(cap) {
  const order = layerOrder(cap.layers);
  const unlayered = order.length - 1;
  const layerIndex = (path) => (path && path.length ? order.indexOf(path.join('.')) : unlayered);
  const specs = ruleSpecs(cap.rules);
  const byId = new Map(cap.rules.map((r) => [r.id, r]));
  const selectors = cap.rules.filter((r) => !r.decl).map((r) => ({
    id: r.id,
    selector: r.selector,
    layer: r.layer && r.layer.length ? layerName(r.layer.join('.')) : null,
    conditions: r.conditions,
    complexes: specs(r).map((x, k) => ({ text: x.text, value: x.value, parts: x.parts, matches: Boolean(r.matched[k]) })),
  }));

  const candidates = new Map();
  const push = (lh, c) => candidates.set(lh, [...(candidates.get(lh) || []), c]);
  for (const r of cap.rules) {
    const matched = r.decl ? byId.get(r.parent).matched : r.matched;
    const list = specs(r);
    const hits = list.filter((_, k) => matched[k]);
    if (!hits.length) continue;
    const off = r.conditions.find((c) => c.ok === false);
    const best = hits.reduce((m, x) => (compare(x.value, m.value) > 0 ? x : m));
    r.decls.forEach((d, k) => {
      for (const lh of d.longhands) {
        push(lh, {
          key: `${r.id}:${k}`,
          rule: r.id,
          selector: best.text,
          spec: best.value,
          attr: false,
          important: d.important,
          layer: layerIndex(r.layer),
          layerName: r.layer && r.layer.length ? layerName(r.layer.join('.')) : null,
          order: r.order * 1e4 + k,
          text: `${d.prop}: ${d.value}${d.important ? ' !important' : ''}`,
          value: d.values ? d.values[lh] : d.value,
          conditions: r.conditions,
          unsure: r.conditions.some((c) => c.ok === null),
          off: off || null,
        });
      }
    });
  }
  if (cap.attr) {
    cap.attr.decls.forEach((d, k) => {
      for (const lh of d.longhands) {
        push(lh, {
          key: `attr:${k}`, rule: 'attr', selector: 'style attribute', spec: ZERO, attr: true, important: d.important,
          layer: unlayered, layerName: null, order: 1e12 + k, text: `${d.prop}: ${d.value}${d.important ? ' !important' : ''}`,
          value: d.values ? d.values[lh] : d.value, conditions: [], unsure: false, off: null,
        });
      }
    });
  }

  for (const lh of [...candidates.keys()]) {
    const t = twin(lh, cap.writingMode, cap.direction);
    if (!t) continue;
    candidates.set(t, [...(candidates.get(t) || []), ...candidates.get(lh).map((c) => ({ ...c, via: lh }))]);
    candidates.delete(lh);
  }
  const props = [];
  for (const [lh, all] of candidates) {
    const live = all.filter((c) => !c.off);
    const sorted = [...live].sort((x, y) => (decide(x, y).wins ? -1 : 1));
    const winner = sorted[0] || null;
    const ranked = sorted.map((c, k) => ({ ...c, beatenBy: k ? decide(winner, c).step : null }));
    const actual = cap.computed[lh];
    const resolved = (c) => cap.resolved[c.key]?.[lh];
    let check = 'none';
    let match = null;
    if (winner) {
      if (cap.animated.includes(lh)) check = 'animated';
      else if (resolved(winner) === undefined) check = 'unknown';
      else if (resolved(winner) === actual) check = 'agrees';
      else {
        match = ranked.find((c) => resolved(c) === actual) || null;
        check = winner.unsure ? 'condition' : match ? 'other' : 'outside';
      }
    }
    props.push({ property: lh, winner: winner && ranked[0], ranked, skipped: all.filter((c) => c.off), actual, check, match: match && match.key, step: ranked[1] ? ranked[1].beatenBy : null });
  }

  const groups = new Map();
  for (const p of props) {
    const key = JSON.stringify([p.ranked.map((c) => [c.rule, c.important, c.beatenBy]), p.skipped.map((c) => c.rule), p.check, p.match && p.match.split(':')[0]]);
    if (!groups.has(key)) groups.set(key, { ...p, properties: [], texts: new Map() });
    const g = groups.get(key);
    g.properties.push(p.property);
    for (const c of [...p.ranked, ...p.skipped]) g.texts.set(c.rule, [...new Set([...(g.texts.get(c.rule) || []), c.text])]);
  }
  const contested = [...groups.values()].map((g) => ({ ...g, finding: finding(g) }));
  return { layers: order.slice(0, -1).map(layerName), selectors, groups: contested };
}

function finding(g) {
  const w = g.winner;
  if (!w || !g.step) return w && w.important ? 'important' : null;
  if (g.step === 'importance') return 'important';
  if (g.step === 'layer') {
    if (w.important) return 'layer-important';
    return w.layerName === null ? 'unlayered' : 'layer';
  }
  return g.step;
}

export const STEPS = ['importance', 'attribute', 'layer', 'specificity', 'order'];
export const FINDINGS = ['important', 'layer', 'layer-important', 'unlayered', 'attribute', 'specificity', 'order'];
