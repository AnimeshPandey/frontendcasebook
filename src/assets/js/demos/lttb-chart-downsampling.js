import { wireToggleDemo } from './_demo-utils.js';
const N = 1_000_000;
const TARGET = 2000;
const SPIKES = 20;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSeries(seed = 61) {
  const r = rng(seed);
  const v = new Float64Array(N);
  let level = 120;
  for (let i = 0; i < N; i++) {
    level += (120 - level) * 0.001 + (r() - 0.5) * 2;
    v[i] = level + (r() - 0.5) * 20;
  }
  const spikes = [];
  for (let k = 0; k < SPIKES; k++) {
    const i = Math.floor(((k + 0.5) * N) / SPIKES + (r() - 0.5) * 20000);
    v[i] = 700 + r() * 500;
    spikes.push(i);
  }
  return { v, spikes };
}

export const stride = (v) => Array.from({ length: TARGET }, (_, k) => Math.round((k * (v.length - 1)) / (TARGET - 1)));

export function lttb(v) {
  const out = [0];
  const every = (v.length - 2) / (TARGET - 2);
  let a = 0;
  for (let b = 0; b < TARGET - 2; b++) {
    const from = Math.floor(b * every) + 1;
    const to = Math.floor((b + 1) * every) + 1;
    const nFrom = to;
    const nTo = Math.min(Math.floor((b + 2) * every) + 1, v.length);
    let ax = 0;
    let ay = 0;
    for (let i = nFrom; i < nTo; i++) { ax += i; ay += v[i]; }
    ax /= nTo - nFrom;
    ay /= nTo - nFrom;
    let best = from;
    let max = -1;
    for (let i = from; i < to; i++) {
      const area = Math.abs((a - ax) * (v[i] - v[a]) - (a - i) * (ay - v[a]));
      if (area > max) { max = area; best = i; }
    }
    out.push(best);
    a = best;
  }
  out.push(v.length - 1);
  return out;
}

export function score(v, spikes, idx) {
  const kept = new Set(idx);
  let lo = Infinity;
  let hi = -Infinity;
  for (const i of idx) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
  let LO = Infinity;
  let HI = -Infinity;
  for (let i = 0; i < v.length; i++) { LO = Math.min(LO, v[i]); HI = Math.max(HI, v[i]); }
  return { kept: spikes.map((i) => kept.has(i)), range: (hi - lo) / (HI - LO), lo, hi };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A dashboard asks for ${N.toLocaleString('en')} latency readings and draws them in a chart about ${TARGET.toLocaleString('en')} pixels wide, so it keeps ${TARGET.toLocaleString('en')} points. Twenty of the readings are real spikes, the reason anyone opens this chart. ${fixed ? 'The chart keeps points with Largest-Triangle-Three-Buckets (LTTB): in each bucket of about 500 readings, the one that changes the line\'s shape most.' : 'The chart keeps every 500th reading.'}</p>
    <button class="dk-btn dk-mt-8" type="button" data-run>Load ${N.toLocaleString('en')} points and draw</button>
    <div class="dk-mt-8 dk-fs-13 dk-lh-16" data-out role="status"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const { v, spikes } = makeSeries();
    const t0 = performance.now();
    const idx = (fixed ? lttb : stride)(v);
    const ms = performance.now() - t0;
    const s = score(v, spikes, idx);
    const n = s.kept.filter(Boolean).length;
    const y = (x) => (100 - ((x - s.lo) / (s.hi - s.lo)) * 96 - 2).toFixed(1);
    const pts = idx.map((i, k) => `${k},${y(v[i])}`).join(' ');
    const marks = s.kept.map((k) => `<span class="dk-inline-block dk-w-10 dk-h-10 dk-m-1 dk-r-full" style="${k ? `background:var(--casebook-ok);` : `border:2px solid var(--casebook-critical);box-sizing:border-box;`};"></span>`).join('');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0-0-2">Top of the chart: ${Math.round(s.hi).toLocaleString('en')} ms</p>
      <svg class="dk-block dk-w-full dk-h-120 dk-border dk-r-6" viewBox="0 0 ${TARGET} 100" preserveAspectRatio="none" role="img" aria-label="Latency chart drawn from ${TARGET.toLocaleString('en')} points, showing ${n} of ${SPIKES} spikes">
        <polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
      </svg>
      <p class="dk-m-6-0-2">Spikes on the chart, kept or lost:</p>
      <div class="dk-lh-0" aria-hidden="true">${marks}</div>
      <p class="dk-m-t6">${fixed
        ? `<strong class="dk-ok">${n} of ${SPIKES} spikes drawn</strong>, and ${Math.round(s.range * 100)}% of the data's range shows.`
        : `<strong class="dk-bad">${n} of ${SPIKES} spikes drawn.</strong> The chart shows ${Math.round(s.range * 100)}% of the data's range and looks calm through the incident.`} Picking the points took ${Math.max(1, Math.round(ms))} ms.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
