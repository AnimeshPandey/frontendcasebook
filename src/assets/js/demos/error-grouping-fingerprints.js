import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SEED = 1;
const EVENTS = 1000;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CAUSES = [
  { weight: 0.6, fns: ['loadOrder', 'renderOrderPage'], message: (r, n) => { const id = n(10000, 99999); return `Failed to load order ${id}: 404 from https://api.example.com/orders/${id}`; } },
  { weight: 0.3, fns: ['parsePrice', 'renderCart'], message: (r, n) => `Invalid price "${(r() * 90).toFixed(2).replace('.', ',')}" for SKU ${n(100000, 999999)}` },
  { weight: 0.1, fns: ['loadRoute', 'navigate'], message: (r, n) => `Loading chunk ${n(0x10000000, 0xffffffff).toString(16)} failed.` },
];

export function errorStream(seed = SEED, count = EVENTS) {
  const r = rng(seed);
  const n = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const builds = Array.from({ length: 5 }, () => n(0x1000, 0xffff).toString(16));
  const out = [];
  for (let i = 0; i < count; i++) {
    const x = r();
    const cause = x < 0.6 ? 0 : x < 0.9 ? 1 : 2;
    const c = CAUSES[cause];
    const b = n(0, 4);
    const frames = c.fns.map((fn, k) => ({ fn, file: `app.${builds[b]}.js`, line: 1, col: 1000 * (cause + 1) + 37 * b + k * 11 }));
    out.push({ cause, message: c.message(r, n), frames });
  }
  return out;
}

export function normalizeMessage(m) {
  return m
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/"[^"]*"|'[^']*'/g, '<str>')
    .replace(/\b[0-9a-f]*\d[0-9a-f]*\b/gi, '<id>');
}

export const KEYS = {
  message: (e) => e.message,
  frame: (e) => `${e.frames[0].fn} ${e.frames[0].file}:${e.frames[0].line}:${e.frames[0].col}`,
  fingerprint: (e) => `${normalizeMessage(e.message)} | ${e.frames.map((f) => f.fn).join(' < ')}`,
};

export function groupBy(events, key) {
  const m = new Map();
  for (const e of events) m.set(key(e), (m.get(key(e)) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">1,000 errors from one day, caused by three bugs, spread over five builds. ${fixed ? 'The tracker groups by a fingerprint: the message with ids, URLs and quoted values replaced, plus the function names in the stack, without file, line or column.' : 'The tracker groups by the raw error message.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Group 1,000 errors</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const events = errorStream();
    const groups = groupBy(events, fixed ? KEYS.fingerprint : KEYS.message);
    const counts = Object.fromEntries(Object.entries(KEYS).map(([k, f]) => [k, groupBy(events, f).length]));
    const top = groups.slice(0, 5).map(([k, c]) => `<li style="display:grid;grid-template-columns:3rem minmax(0,1fr);gap:8px;"><strong style="font-variant-numeric:tabular-nums;text-align:right;">${c}</strong><code style="overflow-wrap:anywhere;">${esc(k)}</code></li>`).join('');
    const rows = [['Raw message', counts.message], ['Top frame with file, line and column', counts.frame], ['Fingerprint', counts.fingerprint]]
      .map(([k, v]) => `<tr><th scope="row" style="text-align:left;font-weight:400;padding:2px 12px 2px 0;">${k}</th><td style="text-align:right;font-variant-numeric:tabular-nums;">${v.toLocaleString('en')}</td></tr>`).join('');
    vp.querySelector('[data-out]').innerHTML = `${fixed
      ? `<strong style="color:${OK};">${groups.length} issues, biggest first.</strong> The order bug alone is ${groups[0][1]} of the 1,000 errors, so it gets fixed first.`
      : `<strong style="color:${BAD};">${groups.length.toLocaleString('en')} issues.</strong> Almost every error is its own issue, each seen once or twice, so nobody can tell that one bug caused 6 in 10 of them.`}
      <p style="margin:8px 0 4px;">Top five issues:</p>
      <ol style="list-style:none;padding:0;margin:0;display:grid;gap:4px;font-size:12px;">${top}</ol>
      <table style="margin-top:10px;font-size:13px;border-collapse:collapse;"><caption style="text-align:left;padding-bottom:4px;">Issues per grouping key</caption><tbody>${rows}</tbody></table>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
