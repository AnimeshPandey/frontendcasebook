import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TESTS = 500;
const FLAKY = 50;
const RATE = 0.02;
const RUNS = 1000;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A test fails only if every attempt fails; real bugs always fail.
export function simulate(retries, seed = 54) {
  const r = rng(seed);
  const flakes = new Map();
  let red = 0;
  let caught = 0;
  const strip = [];
  for (let run = 0; run < RUNS; run++) {
    const bug = run % 2 ? Math.floor(r() * TESTS) : -1;
    let failed = false;
    for (let t = 0; t < TESTS; t++) {
      if (t === bug) { failed = true; continue; }
      if (t >= FLAKY) continue;
      let attempt = 0;
      while (attempt <= retries && r() < RATE) attempt++;
      if (attempt > retries) failed = true;
      else if (attempt > 0) flakes.set(t, (flakes.get(t) || 0) + 1);
    }
    if (bug < 0) { if (failed) red++; if (strip.length < 100) strip.push(failed); }
    else if (failed) caught++;
  }
  return { falseRed: red / (RUNS / 2), caught: caught / (RUNS / 2), strip, flakes: [...flakes].sort((a, b) => b[1] - a[1]) };
}

function setup(vp, mode) {
  const retries = mode === 'fixed' ? 1 : 0;
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A suite of ${TESTS} tests. ${FLAKY} of them fail 2% of the time for no reason, an average of 0.2% across the suite. The CI gate runs it ${RUNS.toLocaleString('en')} times: half on clean code, half with a real bug in one random test. ${retries ? 'A failed test is retried once, and a test that passes on the retry is reported as flaky.' : 'Any failed test turns the run red.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run the suite ${RUNS.toLocaleString('en')} times</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const s = simulate(retries);
    const pct = (x) => `${(x * 100).toFixed(1)}%`;
    const dots = s.strip.map((red) => `<span style="display:inline-block;width:10px;height:10px;margin:1px;border-radius:2px;background:${red ? BAD : OK};"></span>`).join('');
    const report = retries
      ? `<p style="margin:6px 0 0;">Flake report: ${s.flakes.length} tests passed only on the retry, most often test #${s.flakes[0][0] + 1} (${s.flakes[0][1]} times). They still need fixing, but they no longer block a merge.</p>`
      : '';
    vp.querySelector('[data-out]').innerHTML = `${retries
      ? `<strong style="color:${OK};">${pct(s.falseRed)} of clean runs go red.</strong>`
      : `<strong style="color:${BAD};">${pct(s.falseRed)} of clean runs go red</strong>, nearly two in three, with no bug in the code.`} Real bugs caught: ${pct(s.caught)}.
      <p style="margin:6px 0 2px;">The first 100 clean runs, red or green:</p>
      <div aria-hidden="true" style="line-height:0;">${dots}</div>${report}`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
