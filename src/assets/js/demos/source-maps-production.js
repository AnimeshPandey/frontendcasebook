import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const ORIGINAL = [
  '// TODO: remove the STAFF50 bypass before the sale',
  'export function applyDiscount(cart, code) {',
  '  const rule = DISCOUNTS[code];',
  '  return cart.total - rule.amount;',
  '}',
];
const MINIFIED = 'export function a(t,n){const o=r[n];return t.total-o.amount}';
const NAMES = ['applyDiscount', 'rule'];
const at = (s) => MINIFIED.indexOf(s);
const SEGMENTS = [
  [0, 1, 0],
  [at('a('), 1, 16, 0],
  [at('const'), 2, 2],
  [at('o=r'), 2, 8, 1],
  [at('return'), 3, 2],
  [at('o.amount'), 3, 22, 1],
];

function vlq(n) {
  let v = n < 0 ? (-n << 1) | 1 : n << 1;
  let out = '';
  do { let digit = v & 31; v >>>= 5; if (v) digit |= 32; out += B64[digit]; } while (v);
  return out;
}

function encode(segments) {
  const prev = [0, 0, 0, 0];
  return segments.map(([col, line, srcCol, name]) => {
    const fields = [col - prev[0], 0, line - prev[1], srcCol - prev[2]];
    if (name !== undefined) fields.push(name - prev[3]);
    prev[0] = col; prev[1] = line; prev[2] = srcCol; if (name !== undefined) prev[3] = name;
    return fields.map(vlq).join('');
  }).join(',');
}

function decode(mappings) {
  const prev = [0, 0, 0, 0, 0];
  return mappings.split(',').map((seg) => {
    const nums = [];
    let v = 0;
    let shift = 0;
    for (const ch of seg) {
      const d = B64.indexOf(ch);
      v += (d & 31) << shift;
      if (d & 32) { shift += 5; continue; }
      nums.push(v & 1 ? -(v >>> 1) : v >>> 1);
      v = 0;
      shift = 0;
    }
    nums.forEach((n, i) => { prev[i] += n; });
    return { col: prev[0], line: prev[2], srcCol: prev[3], name: nums.length > 4 ? NAMES[prev[4]] : null };
  });
}

const MAP = { version: 3, file: 'main.3f9c1b.js', sources: ['src/cart.ts'], names: NAMES, mappings: encode(SEGMENTS), sourcesContent: [ORIGINAL.join('\n')] };
const ERROR_COL = at('o.amount') + 2;

function symbolicate(map, col) {
  const segs = decode(map.mappings);
  const hit = segs.filter((s) => s.col <= col).pop();
  const fn = segs.find((s) => s.col === at('a('));
  return `at ${fn.name} (${map.sources[0]}:${hit.line + 1}:${hit.srcCol + 1})`;
}

function setup(vp, mode) {
  const publicMap = mode === 'broken';
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>// vite.config.js
build: { sourcemap: ${publicMap ? 'true' : "'hidden'"} }${publicMap ? '' : '\n// CI uploads dist/**/*.map to the error tracker, then deletes them'}</code></pre>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-error style="${BTN}font-weight:600;">Trigger the checkout error</button>
      <button type="button" data-snoop style="${BTN}">Open DevTools as a stranger</button>
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;color:var(--casebook-ink);word-break:break-word;"></div>`;

  const $ = (s) => vp.querySelector(s);
  $('[data-error]').addEventListener('click', () => {
    $('[data-out]').innerHTML = `Raw stack: <code>TypeError: Cannot read properties of undefined (reading 'amount') at a (main.3f9c1b.js:1:${ERROR_COL + 1})</code><br>Error tracker, after decoding the map's <code>mappings</code> (<code>${MAP.mappings}</code>): <strong style="color:${OK};"><code>${symbolicate(MAP, ERROR_COL)}</code></strong>`;
  });
  $('[data-snoop]').addEventListener('click', () => {
    $('[data-out]').innerHTML = publicMap
      ? `<code>main.3f9c1b.js</code> ends with <code>//# sourceMappingURL=main.3f9c1b.js.map</code>. GET it: <strong style="color:${BAD};">200</strong>. Its <code>sourcesContent</code> holds your source, comments included:<pre style="margin:6px 0 0;padding:6px 8px;border:1px solid var(--casebook-border);border-radius:6px;font-size:12px;overflow:auto;">${ORIGINAL.join('\n')}</pre>`
      : `<code>main.3f9c1b.js</code> has no <code>sourceMappingURL</code> comment. GET <code>main.3f9c1b.js.map</code>: <strong style="color:${OK};">404</strong>. A stranger sees only <code>${MINIFIED}</code>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
