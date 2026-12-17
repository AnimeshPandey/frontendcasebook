import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const VISITS = 10000;
const FULL = { kb: 2400, js: 1200, mb: 700 };
const LITE = { kb: 300, js: 90, mb: 160 };
// cpu is seconds per MB of JavaScript, down is Mbps.
const PHONES = [
  { name: 'Fast phones and laptops', share: 0.3, cpu: 0.4, gb: 8 },
  { name: 'Mid-range phones', share: 0.35, cpu: 1, gb: 4 },
  { name: 'Low-end phones', share: 0.25, cpu: 2.4, gb: 2 },
  { name: '1 GB phones', share: 0.1, cpu: 4.5, gb: 1 },
];
const NETS = [{ share: 0.6, down: 12, rtt: 60 }, { share: 0.3, down: 3, rtt: 150 }, { share: 0.1, down: 0.8, rtt: 400 }];

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (list, x) => list.find((v) => (x -= v.share) < 0) || list[list.length - 1];
const loadTime = (v, page) => (3 * v.net.rtt) / 1000 + (page.kb * 8) / 1000 / v.net.down + (page.js / 1000) * v.phone.cpu;
const crashes = (v, page) => page.mb > v.phone.gb * 512;
const measuredFast = (v) => v.phone.cpu * (LITE.js / 1000) < 0.15 && v.net.down > 2;

export function serve(strategy, seed = 83) {
  const r = rng(seed);
  const times = [];
  let crashed = 0;
  let rich = 0;
  for (let i = 0; i < VISITS; i++) {
    const v = { phone: pick(PHONES, r()), net: pick(NETS, r()) };
    const first = strategy === 'full' ? FULL : LITE;
    times.push(loadTime(v, first));
    if (strategy === 'full') { if (crashes(v, FULL)) crashed++; else rich++; } else if (measuredFast(v)) { rich++; if (crashes(v, FULL)) crashed++; }
  }
  times.sort((a, b) => a - b);
  return { p75: times[Math.floor(VISITS * 0.75)], crashed, rich: rich / VISITS };
}

// Best of several runs, so one busy moment does not decide.
function timeThisDevice() {
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const t = performance.now();
    let x = 0;
    for (let i = 0; i < 1e6; i++) x = (x + i * 31) % 1000003;
    best = Math.min(best, performance.now() - t + (x < 0 ? 1 : 0));
  }
  return best;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A product page with a 3D viewer: ${(FULL.kb / 1000).toFixed(1)} MB, half of it JavaScript. ${VISITS.toLocaleString('en')} people open it on laptops, mid-range phones and phones with 1 GB of memory. ${fixed ? `Everyone gets the ${LITE.kb} KB page with photos first. If that page ran and downloaded quickly, the 3D viewer loads after it.` : 'Everyone gets all of it.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Serve ${VISITS.toLocaleString('en')} visits</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = serve(fixed ? 'lite' : 'full');
    const c = fixed ? OK : BAD;
    const cell = (k, v, color) => `<div><dt style="font-size:12px;color:var(--casebook-ink-muted);">${k}</dt><dd style="margin:0;font-size:18px;font-weight:700;${color ? `color:${color};` : ''}">${v}</dd></div>`;
    let device = '';
    if (fixed) {
      const ms = timeThisDevice();
      const save = Boolean(navigator.connection && navigator.connection.saveData);
      const fast = ms < 15 && !save;
      device = `<p style="margin:8px 0 0;"><strong>Your device:</strong> a short test loop took ${ms < 1 ? 'under 1' : Math.round(ms)} ms${save ? ', and Save-Data is on' : ''}. This page would ${fast ? 'load the 3D viewer for you' : 'keep you on the photos'}.</p>`;
    }
    vp.querySelector('[data-out]').innerHTML = `
      <dl style="margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:8px;">
        ${cell('Three in four load within', `${r.p75.toFixed(1)} s`, c)}
        ${cell('Tabs that ran out of memory', r.crashed.toLocaleString('en'), c)}
        ${cell('Got the 3D viewer', `${Math.round(r.rich * 100)}%`)}
      </dl>
      <p style="margin:8px 0 0;">${fixed
        ? 'Nobody waits for the viewer, and only devices that proved they could run it download it.'
        : `The ${r.crashed.toLocaleString('en')} people on 1 GB phones saw the tab reload itself, and then crash again.`}</p>${device}`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
