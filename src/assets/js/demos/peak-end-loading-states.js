import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const ACCENT = '#B8562F';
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
    <button type="button" data-run style="${BTN}font-weight:600;">Generate the quarterly report</button>
    <div data-panel style="margin-top:10px;min-height:190px;padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);font-size:13px;color:var(--casebook-ink);"></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Total wait</div><div data-total style="font-size:18px;font-weight:700;">-</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Longest time with nothing moving</div><div data-stall style="font-size:18px;font-weight:700;">-</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">How it ended</div><div data-end style="font-size:14px;font-weight:700;">-</div></div>
    </div>
    <div data-rate style="margin-top:10px;font-size:13px;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  const panel = $('[data-panel]');
  const bar = (pct) => `<div aria-hidden="true" style="height:8px;border-radius:4px;background:var(--casebook-border);overflow:hidden;"><div data-fill style="height:100%;width:${pct}%;background:${ACCENT};"></div></div>`;
  const showRatings = () => {
    const label = { broken: 'Stalled bar', fixed: 'Step by step' };
    const done = Object.keys(ratings);
    $('[data-rate]').innerHTML = `
      <div role="group" aria-label="How did that wait feel?" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
        <span>How did that wait feel?</span>
        ${['Short', 'About right', 'Long'].map((r) => `<button type="button" data-r="${r}" aria-pressed="${ratings[mode] === r}" style="${BTN}padding:4px 10px;font-size:12.5px;${ratings[mode] === r ? 'font-weight:700;' : ''}">${r}</button>`).join('')}
      </div>
      ${done.length ? `<p style="margin:6px 0 0;color:var(--casebook-ink-muted);">Your ratings: ${done.map((k) => `${label[k]}: <strong style="color:var(--casebook-ink);">${ratings[k]}</strong>`).join(', ')}. Both took ${(TOTAL / 1000).toFixed(1)} s.</p>` : ''}`;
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
      panel.innerHTML = `<div style="font-weight:700;margin-bottom:6px;">Building your report</div><div data-bar>${bar(0)}</div><ol data-steps style="margin:10px 0 0;padding-left:20px;line-height:1.6;"></ol>`;
    } else {
      panel.innerHTML = `<div style="font-weight:700;margin-bottom:6px;">Loading…</div><div data-bar>${bar(0)}</div><p data-pct style="margin:6px 0 0;color:var(--casebook-ink-muted);">0%</p>`;
    }

    const tick = () => {
      if (ac.signal.aborted) return;
      const t = performance.now() - t0;
      if (t >= TOTAL) return finish();
      if (fixed) {
        const pct = Math.round((t / TOTAL) * 100);
        panel.querySelector('[data-fill]').style.width = `${pct}%`;
        const items = STEPS.map(([name, a, z]) => {
          if (t >= z) return `<li style="color:${OK};">✓ ${name}</li>`;
          if (t < a) return `<li style="color:var(--casebook-ink-muted);">${name}</li>`;
          if (name.startsWith('Joining')) {
            const rows = Math.round(((t - a) / (z - a)) * ROWS / 10000) * 10000;
            return `<li><strong>${name}</strong><br><span style="font-size:12px;color:var(--casebook-ink-muted);">${rows.toLocaleString()} of ${ROWS.toLocaleString()}. This is the longest step, about 4 seconds.</span></li>`;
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
      const report = `<h3 data-head tabindex="-1" style="margin:0 0 6px;font-size:15px;">Q3 revenue report</h3><ul style="margin:0;padding-left:18px;line-height:1.6;"><li>Revenue up 8% on Q2</li><li>EU now 41% of sales</li><li>Refunds down to 1.2%</li></ul>`;
      if (fixed) {
        panel.innerHTML = `<div role="status" style="margin-bottom:10px;padding:8px 10px;border-radius:8px;background:rgba(47,138,74,.12);color:${OK};font-weight:700;">✓ Report ready. 3 things changed since last quarter.</div>${report}`;
        panel.querySelector('[data-head]').focus({ preventScroll: true });
      } else panel.innerHTML = report;
      $('[data-total]').textContent = `${(total / 1000).toFixed(1)} s`;
      $('[data-stall]').textContent = `${(longest / 1000).toFixed(1)} s`;
      $('[data-stall]').style.color = longest > 1000 ? BAD : OK;
      $('[data-end]').textContent = fixed ? 'A clear finish and a summary' : 'Content swapped in, no message';
      $('[data-end]').style.color = fixed ? OK : BAD;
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
  panel.innerHTML = '<p style="margin:0;color:var(--casebook-ink-muted);">The report takes about 5.6 seconds to build in both modes.</p>';
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
