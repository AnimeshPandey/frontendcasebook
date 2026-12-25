import { wireToggleDemo, PRM, simulateAsync } from './_demo-utils.js';

function stepRow(label, ms, color, done) {
  const barW = Math.min(100, Math.round((ms / 2000) * 100));
  return `<div class="dk-mb-6">
  <div class="dk-flex dk-between dk-fs-11 dk-faint dk-mb-2">
    <span>${label}</span><span>${done ? ms + 'ms' : '—'}</span>
  </div>
  <div class="dk-h-6 dk-bg-border dk-r-3 dk-overflow-hidden">
    <div class="dk-h-full dk-r-3 ${PRM ? 'dk-transition-none' : 'dk-transition-width-0-3s-ease'}" style="width:${done ? barW : 0}%;background:${color};"></div>
  </div>
</div>`;
}

export function initDemo(root) {
  function setup(vp, isStatic) {
    const STEPS_DYNAMIC = [
      { label: 'DNS lookup',     ms: 80,   color: 'var(--casebook-accent)' },
      { label: 'TCP handshake',  ms: 120,  color: 'var(--casebook-accent)' },
      { label: 'API fetch',      ms: 820,  color: 'var(--casebook-warn)' },
      { label: 'DB query',       ms: 380,  color: 'var(--casebook-warn)' },
      { label: 'HTML render',    ms: 160,  color: 'var(--casebook-ok)' },
    ];
    const STEPS_STATIC = [
      { label: 'CDN cache hit',  ms: 18,  color: 'var(--casebook-ok)' },
      { label: 'HTML served',    ms: 45,  color: 'var(--casebook-ok)' },
      { label: 'API fetch',      ms: 0,   color: 'var(--casebook-ink-faint)', skipped: true },
      { label: 'DB query',       ms: 0,   color: 'var(--casebook-ink-faint)', skipped: true },
    ];

    const steps = isStatic ? STEPS_STATIC : STEPS_DYNAMIC;
    const totalMs = steps.filter(s => !s.skipped).reduce((a, b) => a + b.ms, 0);

    function drawSteps(done) {
      return `<div>${steps.map((s, i) => {
        if (s.skipped) return `<div class="dk-mb-6 dk-fs-11 dk-faint dk-flex dk-between"><span>↷ ${s.label}</span><span>skipped at build time</span></div>`;
        return stepRow(s.label, s.ms, s.color, done > i);
      }).join('')}</div>`;
    }

    vp.innerHTML = `<div class="dk-p-14-16">
<p class="dk-fs-11 dk-faint dk-m-b10">
  ${isStatic ? '✓ Static, pre-rendered at build; API/DB not on request path' : '✗ Server-rendered, full round-trip on every request'}
</p>
<div id="cbk-steps">${drawSteps(0)}</div>
<div class="dk-flex dk-gap-12 dk-items-center dk-mt-10 dk-wrap">
  <button class="dk-btn dk-btn--primary" id="cbk-load">Load page</button>
  <span class="dk-fs-12 dk-faint" id="cbk-ttfb"></span>
</div>
</div>`;

    let running = false;
    vp.querySelector('#cbk-load').addEventListener('click', async () => {
      if (running) return;
      running = true;
      const stepsEl = vp.querySelector('#cbk-steps');
      const ttfb = vp.querySelector('#cbk-ttfb');
      const btn = vp.querySelector('#cbk-load');
      btn.disabled = true;
      if (ttfb) ttfb.textContent = '';

      let cumulative = 0;
      for (let i = 0; i < steps.length; i++) {
        if (!steps[i].skipped) {
          await simulateAsync(PRM ? 0 : steps[i].ms * 0.6);
          cumulative += steps[i].ms;
        }
        if (stepsEl) stepsEl.innerHTML = drawSteps(i + 1);
      }

      if (ttfb) ttfb.textContent = `TTFB: ${totalMs}ms`;
      running = false;
      btn.disabled = false;
    });
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
