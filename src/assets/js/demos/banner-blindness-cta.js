import { wireToggleDemo } from './_demo-utils.js';
const ROWS = [['March orders', '1,204'], ['Refunds', '38'], ['New customers', '311']];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let exports = 0;
  let firstFail = 0;
  vp.innerHTML = `
    <div class="dk-border dk-r-8 dk-overflow-hidden dk-fs-13">
      <div class="dk-flex dk-between dk-p-8-10 dk-border-b"><strong>Reports</strong><span>Account</span></div>
      ${fixed ? '' : `<div style="margin:8px;padding:10px 12px;border-radius:10px;background:linear-gradient(90deg,color-mix(in oklab,var(--casebook-critical) 55%,var(--casebook-bg)),color-mix(in oklab,var(--casebook-warn) 75%,var(--casebook-bg)));color:var(--casebook-ink);display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
        <span><strong>🎉 Heads up!</strong> Your card expires soon. Update now to keep exporting!</span>
        <button class="dk-btn" type="button" data-update>Update</button>
      </div>`}
      <div class="dk-p-10">
        <table class="dk-w-full dk-collapse">${ROWS.map(([k, v]) => `<tr><th class="dk-text-left dk-fw-400 dk-p-4-0 dk-border-b" scope="row">${k}</th><td class="dk-text-right dk-p-4-0 dk-border-b">${v}</td></tr>`).join('')}</table>
        <button class="dk-btn dk-mt-10" type="button" data-export>Export CSV</button>
        <div class="dk-mt-6" data-msg></div>
      </div>
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');

  const update = () => {
    if (!exports) { out.textContent = 'Card updated. Now try the export.'; return; }
    const secs = ((performance.now() - firstFail) / 1000).toFixed(1);
    out.innerHTML = `Card updated after <strong class="${exports > 1 ? 'dk-bad' : 'dk-ok'}">${exports} export ${exports === 1 ? 'attempt' : 'attempts'}</strong> and ${secs} s. ${fixed ? 'The fix sat next to the button that failed.' : 'The explanation was in the one place people have learned to skip.'}`;
    exports = 0;
    $('[data-msg]').innerHTML = '';
  };
  $('[data-update]')?.addEventListener('click', update);

  $('[data-export]').addEventListener('click', () => {
    exports += 1;
    if (exports === 1) firstFail = performance.now();
    $('[data-msg]').innerHTML = fixed
      ? `<div class="dk-p-8-10 dk-border-bad dk-r-6" role="alert">Export needs an active plan. Your card ending 4242 expired on 30 November. <button class="dk-btn dk-ml-4" type="button" data-update>Update card</button></div>`
      : `<span class="dk-fs-12 dk-opacity-7">Something went wrong. Try again.</span>`;
    $('[data-msg] [data-update]')?.addEventListener('click', update);
    out.innerHTML = `Export attempts that failed: <strong class="dk-bad">${exports}</strong>. Find out why and fix it.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
