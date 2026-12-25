import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const STEPS = [['Fetching 3 data sources', 0, 900], ['Joining 1.2 million rows', 900, 4600], ['Drawing charts', 4600, 5600]];
const TOTAL = 5600;
const TICK = 100;
const ROWS = 1200000;
const ratings = {};

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearInterval); };
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <button class="dk-btn" type="button" data-run>Generate the quarterly report</button>
    <div class="dk-mt-10 dk-min-h-190 dk-p-12 dk-border dk-r-10 dk-bg dk-fs-13 dk-ink" data-panel></div>
    <div class="dk-grid dk-cols-140 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Total wait</div><div class="dk-fs-18 dk-fw-700" data-total>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Longest time with nothing moving</div><div class="dk-fs-18 dk-fw-700" data-stall>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">How it ended</div><div class="dk-fs-14 dk-fw-700" data-end>-</div></div>
    </div>
    <div class="dk-mt-10 dk-fs-13 dk-ink" data-rate></div>`;

  const $ = (s) => vp.querySelector(s);
  const panel = $('[data-panel]');
  const bar = (pct) => `<div class="dk-h-8 dk-r-4 dk-bg-border dk-overflow-hidden" aria-hidden="true"><div class="dk-h-full dk-bg-accent" data-fill style="width:${pct}%;"></div></div>`;
  const showRatings = () => {
    const label = { broken: 'Stalled bar', fixed: 'Step by step' };
    const done = Object.keys(ratings);
    $('[data-rate]').innerHTML = `
      <div class="dk-flex dk-wrap dk-gap-6 dk-items-center" role="group" aria-label="How did that wait feel?">
        <span>How did that wait feel?</span>
        ${['Short', 'About right', 'Long'].map((r) => `<button type="button" data-r="${r}" aria-pressed="${ratings[mode] === r}" style="${BTN}padding:4px 10px;font-size:12.5px;${ratings[mode] === r ? 'font-weight:700;' : ''}">${r}</button>`).join('')}
      </div>
      ${done.length ? `<p class="dk-m-t6 dk-muted">Your ratings: ${done.map((k) => `${label[k]}: <strong class="dk-ink">${ratings[k]}</strong>`).join(', ')}. Both took ${(TOTAL / 1000).toFixed(1)} s.</p>` : ''}`;
  };

  const run = () => {
    timers.forEach(clearInterval);
    timers.clear();
    $('[data-rate]').innerHTML = '';
    $('[data-end]').textContent = '-';
    const t0 = performance.now();
    let last = t0;
    let longest = 0;
    let shown = '';
    const changed = (sig) => {
      const now = performance.now();
      if (sig !== shown) { longest = Math.max(longest, now - last); last = now; shown = sig; }
    };

    if (fixed) {
      panel.innerHTML = `<div class="dk-fw-700 dk-mb-6">Building your report</div><div data-bar>${bar(0)}</div><ol class="dk-m-t10 dk-pl-20 dk-lh-16" data-steps></ol>`;
    } else {
      panel.innerHTML = `<div class="dk-fw-700 dk-mb-6">Loading…</div><div data-bar>${bar(0)}</div><p class="dk-m-t6 dk-muted" data-pct>0%</p>`;
    }

    const tick = () => {
      if (ac.signal.aborted) return;
      const t = performance.now() - t0;
      if (t >= TOTAL) return finish();
      if (fixed) {
        const pct = Math.round((t / TOTAL) * 100);
        panel.querySelector('[data-fill]').style.width = `${pct}%`;
        const items = STEPS.map(([name, a, z]) => {
          if (t >= z) return `<li class="dk-ok" data-no-mark>✓ ${name}</li>`;
          if (t < a) return `<li class="dk-muted">${name}</li>`;
          if (name.startsWith('Joining')) {
            const rows = Math.round(((t - a) / (z - a)) * ROWS / 10000) * 10000;
            return `<li><strong>${name}</strong><br><span class="dk-fs-12 dk-muted">${rows.toLocaleString()} of ${ROWS.toLocaleString()}. This is the longest step, about 4 seconds.</span></li>`;
          }
          return `<li><strong>${name}…</strong></li>`;
        });
        panel.querySelector('[data-steps]').innerHTML = items.join('');
        changed(`${pct}|${items.join('')}`);
      } else {
        const pct = t < 300 ? 30 : t < 600 ? 60 : t < 900 ? 90 : 99;
        panel.querySelector('[data-fill]').style.width = `${pct}%`;
        panel.querySelector('[data-pct]').textContent = `${pct}%`;
        changed(String(pct));
      }
    };

    const finish = () => {
      timers.forEach(clearInterval);
      timers.clear();
      changed('done');
      const total = performance.now() - t0;
      const report = `<h3 class="dk-m-b6 dk-fs-15" data-head tabindex="-1">Q3 revenue report</h3><ul class="dk-m-0 dk-pl-18 dk-lh-16"><li>Revenue up 8% on Q2</li><li>EU now 41% of sales</li><li>Refunds down to 1.2%</li></ul>`;
      if (fixed) {
        panel.innerHTML = `<div role="status" style="margin-bottom:10px;padding:8px 10px;border-radius:8px;background:rgba(47,138,74,.12);color:${OK};font-weight:700;">✓ Report ready. 3 things changed since last quarter.</div>${report}`;
        panel.querySelector('[data-head]').focus({ preventScroll: true });
      } else panel.innerHTML = report;
      $('[data-total]').textContent = `${(total / 1000).toFixed(1)} s`;
      $('[data-stall]').textContent = `${(longest / 1000).toFixed(1)} s`;
      $('[data-stall]').style.color = longest > 1000 ? BAD : OK; $('[data-stall]').dataset.mark = longest > 1000 ? 'bad' : 'ok';
      $('[data-end]').textContent = fixed ? 'A clear finish and a summary' : 'Content swapped in, no message';
      $('[data-end]').style.color = fixed ? OK : BAD; $('[data-end]').dataset.mark = fixed ? 'ok' : 'bad';
      showRatings();
    };

    tick();
    const id = setInterval(tick, TICK);
    timers.add(id);
  };

  $('[data-run]').addEventListener('click', run, { signal: ac.signal });
  vp.addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    ratings[mode] = b.dataset.r;
    showRatings();
  }, { signal: ac.signal });
  panel.innerHTML = '<p class="dk-m-0 dk-muted">The report takes about 5.6 seconds to build in both modes.</p>';
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
