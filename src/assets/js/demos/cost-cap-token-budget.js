import { wireToggleDemo, PRM } from './_demo-utils.js';

function renderMeter(vp, capped) {
  const CAP = 2.0; // dollars
  const WARN = 1.4; // dollars: switch to cheaper model at this point
  let timer = null;

  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">
        ${capped ? '✓ Live cost meter: downgrades the model, then hard-stops at the budget' : '✗ No cost signal: the retry loop runs with nothing visible'}
      </p>
      <div class="dk-flex dk-between dk-items-baseline dk-mb-8">
        <span class="dk-fs-22 dk-fw-700 dk-ink" id="cbk-cost-val">${capped ? '$0.00' : 'No cost shown'}</span>
        ${capped ? '<span class="dk-fs-11 dk-p-3-9 dk-r-10 dk-bg-surface-2 dk-muted" id="cbk-model-badge">gpt-4-class</span>' : ''}
      </div>
      ${capped ? '<div class="dk-h-8 dk-r-4 dk-bg-surface-2 dk-overflow-hidden dk-mb-10"><div class="dk-h-full dk-w-0pct dk-bg-accent dk-transition-width-150ms-linear-background-200ms" id="cbk-cost-bar"></div></div>' : ''}
      <p class="dk-fs-11 dk-faint dk-m-b8">Prices are made up; the growth per retry is the point.</p>
      <p class="dk-fs-12 dk-muted dk-min-h-36 dk-m-b10" id="cbk-cost-status">Ready. Agent about to retry a failing tool call.</p>
      <button id="cbk-cost-run" style="padding:7px 14px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font-size:12px;cursor:pointer;min-height:36px;">▶ Simulate session</button>
    </div>`;

  const valEl = vp.querySelector('#cbk-cost-val');
  const statusEl = vp.querySelector('#cbk-cost-status');
  const badgeEl = vp.querySelector('#cbk-model-badge');
  const barEl = vp.querySelector('#cbk-cost-bar');
  const btn = vp.querySelector('#cbk-cost-run');

  btn.addEventListener('click', () => {
    clearInterval(timer);
    btn.disabled = true;

    let cost = 0;
    let turn = 0;
    let downgraded = false;

    valEl.textContent = capped ? '$0.00' : 'No cost shown';
    if (badgeEl) badgeEl.textContent = 'gpt-4-class';
    if (barEl) {
      barEl.style.width = '0%';
      barEl.style.background = 'var(--casebook-accent)';
    }
    statusEl.textContent = 'Agent retrying a failing tool call…';

    const tick = () => {
      turn++;
      // Each retry re-sends the growing failure history, so per-turn cost climbs.
      const perTurn = capped && downgraded ? 0.015 + turn * 0.001 : 0.03 + turn * 0.004;
      cost += perTurn;
      if (capped) valEl.textContent = '$' + cost.toFixed(2);

      if (capped) {
        const pct = Math.min(100, (cost / CAP) * 100);
        barEl.style.width = pct + '%';

        if (!downgraded && cost >= WARN) {
          downgraded = true;
          badgeEl.textContent = 'cheaper-fallback';
          barEl.style.background = 'var(--casebook-warn)';
        }

        if (cost >= CAP) {
          barEl.style.background = 'var(--casebook-critical)';
          statusEl.textContent = `Session budget reached at retry ${turn}: further tool calls blocked. Start a new session to continue.`;
          clearInterval(timer);
          btn.disabled = false;
          return;
        }
        statusEl.textContent = `Retry ${turn}: tool call still failing, re-sent with growing context.`;
      } else {
        statusEl.textContent = `Retry ${turn}. Tool call still failing, re-sent with growing context. No signal anywhere that this is costing anything.`;
        if (turn >= 60) {
          valEl.textContent = '$' + cost.toFixed(2) + ' so far';
          statusEl.textContent = `Retry ${turn}: still running. That figure first appears on next month's invoice; the demo stops here, the loop would not.`;
          clearInterval(timer);
          btn.disabled = false;
          return;
        }
      }
    };

    timer = setInterval(tick, PRM ? 0 : 90);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => renderMeter(vp, false),
    renderFixed: (vp) => renderMeter(vp, true),
  });
}
