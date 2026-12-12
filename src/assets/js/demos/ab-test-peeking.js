import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TESTS = 1000;
const LOOKS = 10;
const PER_LOOK = 2000;
const RATE = 0.1;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run(peek) {
  const r = rng(2026);
  const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const sd = Math.sqrt(PER_LOOK * RATE * (1 - RATE));
  const stops = Array(LOOKS).fill(0);
  let wins = 0;
  for (let i = 0; i < TESTS; i++) {
    let a = 0;
    let b = 0;
    for (let look = 1; look <= LOOKS; look++) {
      a += Math.max(0, Math.round(PER_LOOK * RATE + sd * normal()));
      b += Math.max(0, Math.round(PER_LOOK * RATE + sd * normal()));
      if (!peek && look < LOOKS) continue;
      const n = look * PER_LOOK;
      const pool = (a + b) / (2 * n);
      const z = (a / n - b / n) / Math.sqrt(pool * (1 - pool) * (2 / n));
      if (Math.abs(z) > 1.96) { wins++; stops[look - 1]++; break; }
    }
  }
  return { wins, stops };
}

function setup(vp, mode) {
  const peek = mode === 'broken';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">1,000 A/A tests: both arms show the same page, so any "winner" is a false positive. Each test collects ${PER_LOOK.toLocaleString('en')} visitors per arm a day for ${LOOKS} days. ${peek ? 'The team checks every day and stops at the first significant result.' : 'The team looks once, on day 10.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run 1,000 A/A tests</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const { wins, stops } = run(peek);
    const pct = ((wins / TESTS) * 100).toFixed(1);
    const max = Math.max(...stops, 1);
    const bars = peek
      ? `<ul role="list" style="list-style:none;padding:0;margin:8px 0 0;display:grid;gap:3px;font-size:12px;">${stops.map((n, d) => `<li style="display:grid;grid-template-columns:3.5rem 1fr 2rem;gap:8px;align-items:center;"><span>Day ${d + 1}</span><span aria-hidden="true" style="height:8px;border-radius:4px;background:${BAD};width:${Math.max(2, (n / max) * 100)}%;"></span><span style="font-variant-numeric:tabular-nums;text-align:right;">${n}</span></li>`).join('')}</ul>`
      : '';
    vp.querySelector('[data-out]').innerHTML = peek
      ? `<strong style="color:${BAD};">${wins} of 1,000 identical tests declared a winner (${pct}%).</strong> The 0.05 threshold assumes one look. Ten looks give chance ten tries. Where the false wins were called:${bars}`
      : `<strong style="color:${OK};">${wins} of 1,000 identical tests declared a winner (${pct}%)</strong>, close to the 5% the threshold promises. Fixing the sample size before the test keeps that promise.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
