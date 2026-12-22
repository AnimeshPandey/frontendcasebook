const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'tokens', 'tokens.json');
const OUT = path.join(ROOT, 'src', 'assets', 'css', 'generated', 'tokens.css');
const THEMES = ['light', 'dark', 'pocket', 'blueprint', 'thermal', 'high-contrast'];

const load = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const entries = (group) => Object.entries(group).filter(([k]) => !k.startsWith('$'));
const meta = (group) => (group.$extensions && group.$extensions.casebook) || {};

function css(t = load()) {
  return Object.values(t).filter((g) => typeof g === 'object' && meta(g).selector).map((g) => {
    const scheme = meta(g)['color-scheme'];
    const lines = [...(scheme ? [`  color-scheme: ${scheme};`] : []), ...entries(g).map(([k, v]) => `  --${k}: ${v.$value};`)];
    return `${meta(g).selector} {\n${lines.join('\n')}\n}\n`;
  }).join('');
}

function write() {
  const out = `/* Generated from tokens/tokens.json by lib/tokens.js. Do not edit. */\n${css()}`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  // Unchanged output is not rewritten, so `eleventy --serve` does not rebuild in a loop.
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== out) fs.writeFileSync(OUT, out);
  return OUT;
}

function theme(name, t = load()) {
  const vars = {};
  for (const g of [t.ref, t.look, t[name]]) for (const [k, v] of entries(g)) vars[k] = v.$value;
  const get = (k, depth = 0) => {
    if (!(k in vars) || depth > 8) throw new Error(`tokens: cannot resolve --${k} in ${name}`);
    return vars[k].replace(/var\(--([\w-]+)\)/g, (_, n) => get(n, depth + 1));
  };
  return Object.fromEntries(Object.keys(vars).map((k) => [k, get(k)]));
}

const rgb = (hex) => {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (!/^[0-9a-f]{6}$/i.test(f)) throw new Error(`tokens: ${hex} is not an opaque hex colour`);
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
};
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const gam = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Machado, Oliveira and Fernandes (2009), full severity.
const CVD = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
const see = (c, m) => {
  if (!m) return c;
  const l = c.map(lin);
  return [0, 1, 2].map((i) => gam(Math.min(1, Math.max(0, m[i * 3] * l[0] + m[i * 3 + 1] * l[1] + m[i * 3 + 2] * l[2]))));
};
const oklab = (c) => {
  const [r, g, b] = c.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const apart = (a, b) => { const p = oklab(a), q = oklab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100; };

const TEXT = ['ink', 'ink-2', 'ink-3', 'casebook-ok', 'casebook-critical', 'casebook-warn', 'broken', 'fixed'];
const STATUS = ['casebook-ok', 'casebook-critical', 'casebook-warn'];
const PAIRS = [['broken', 'fixed'], ...STATUS.flatMap((a, i) => STATUS.slice(i + 1).map((b) => [a, b]))];
const VISION = [['typical', undefined], ...Object.entries(CVD)];

function measure(name, t = load()) {
  const c = Object.fromEntries(Object.entries(theme(name, t)).filter(([, v]) => v.startsWith('#')).map(([k, v]) => [k, rgb(v)]));
  const text = TEXT.flatMap((fg) => ['bg', 'surface-2'].map((bg) => ({ fg, bg, ratio: ratio(c[fg], c[bg]) })));
  const states = ['broken', 'fixed'].map((bg) => ({ fg: 'on-state', bg, ratio: ratio(c['on-state'], c[bg]) }));
  const gaps = PAIRS.flatMap(([a, b]) => VISION.map(([vision, m]) => ({ a, b, vision, apart: apart(see(c[a], m), see(c[b], m)) })));
  return {
    name, label: meta(t[name]).label, text, states, gaps,
    body: ratio(c.ink, c.bg),
    weakest: Math.min(...text.map((x) => x.ratio)),
    edges: ratio(c['border-2'], c.bg),
    apart: Math.min(...gaps.map((x) => x.apart)),
  };
}

module.exports = { THEMES, FILE, OUT, load, css, write, theme, rgb, ratio, apart, see, CVD, measure };
