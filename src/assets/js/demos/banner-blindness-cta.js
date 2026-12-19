import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ROWS = [['March orders', '1,204'], ['Refunds', '38'], ['New customers', '311']];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let exports = 0;
  let firstFail = 0;
  vp.innerHTML = `
    <div style="border:1px solid var(--casebook-border);border-radius:8px;overflow:hidden;font-size:13px;">
      <div style="display:flex;justify-content:space-between;padding:8px 10px;border-bottom:1px solid var(--casebook-border);"><strong>Reports</strong><span>Account</span></div>
      ${fixed ? '' : `<div style="margin:8px;padding:10px 12px;border-radius:10px;background:linear-gradient(90deg,color-mix(in oklab,var(--casebook-critical) 55%,var(--casebook-bg)),color-mix(in oklab,var(--casebook-warn) 75%,var(--casebook-bg)));color:var(--casebook-ink);display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
        <span><strong>🎉 Heads up!</strong> Your card expires soon. Update now to keep exporting!</span>
        <button type="button" data-update style="${BTN}min-height:36px;background:var(--casebook-bg);color:var(--casebook-ink);border-color:var(--casebook-bg);">Update</button>
      </div>`}
      <div style="padding:10px;">
        <table style="width:100%;border-collapse:collapse;">${ROWS.map(([k, v]) => `<tr><th scope="row" style="text-align:left;font-weight:400;padding:4px 0;border-bottom:1px solid var(--casebook-border);">${k}</th><td style="text-align:right;padding:4px 0;border-bottom:1px solid var(--casebook-border);">${v}</td></tr>`).join('')}</table>
        <button type="button" data-export style="${BTN}font-weight:600;margin-top:10px;">Export CSV</button>
        <div data-msg style="margin-top:6px;"></div>
      </div>
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');

  const update = () => {
    if (!exports) { out.textContent = 'Card updated. Now try the export.'; return; }
    const secs = ((performance.now() - firstFail) / 1000).toFixed(1);
    out.innerHTML = `Card updated after <strong style="color:${exports > 1 ? BAD : OK};">${exports} export ${exports === 1 ? 'attempt' : 'attempts'}</strong> and ${secs} s. ${fixed ? 'The fix sat next to the button that failed.' : 'The explanation was in the one place people have learned to skip.'}`;
    exports = 0;
    $('[data-msg]').innerHTML = '';
  };
  $('[data-update]')?.addEventListener('click', update);

  $('[data-export]').addEventListener('click', () => {
    exports += 1;
    if (exports === 1) firstFail = performance.now();
    $('[data-msg]').innerHTML = fixed
      ? `<div role="alert" style="padding:8px 10px;border:1px solid ${BAD};border-radius:6px;">Export needs an active plan. Your card ending 4242 expired on 30 November. <button type="button" data-update style="${BTN}min-height:32px;margin-left:4px;">Update card</button></div>`
      : `<span style="font-size:12px;opacity:.7;">Something went wrong. Try again.</span>`;
    $('[data-msg] [data-update]')?.addEventListener('click', update);
    out.innerHTML = `Export attempts that failed: <strong style="color:${BAD};">${exports}</strong>. Find out why and fix it.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
