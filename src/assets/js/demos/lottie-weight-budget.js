import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const LOTTIE_KB = 76.8;
const JSON_KB = 38;
const KBPS = 1000;
const CHECK_CSS = `.check path{stroke-dasharray:48;stroke-dashoffset:48;animation:draw .5s ease-out forwards}@keyframes draw{to{stroke-dashoffset:0}}@media (prefers-reduced-motion:reduce){.check path{animation:none;stroke-dashoffset:0}}`;
const CHECK_SVG = `<svg class="check" viewBox="0 0 52 52" width="52" height="52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="#2F8A4A" stroke-width="3"/><path d="M15 27l7 7 15-15" fill="none" stroke="#2F8A4A" stroke-width="4" stroke-linecap="round"/></svg>`;
const CSS_BYTES = new Blob([CHECK_CSS + CHECK_SVG]).size;

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const kb = fixed ? CSS_BYTES / 1024 : LOTTIE_KB + JSON_KB;
  vp.innerHTML = `
    <style>${CHECK_CSS.replaceAll('.check', '[data-stage] .check')}</style>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      ${(fixed
        ? [['Inline SVG and CSS for the check', `${CSS_BYTES} bytes`]]
        : [['lottie-web 5.13 (gzipped)', `${LOTTIE_KB} KB`], ['Animation JSON (sample)', `${JSON_KB} KB`]]
      ).map(([a, b]) => `<tr><th scope="row" style="text-align:left;font-weight:400;padding:4px 0;border-bottom:1px solid var(--casebook-border);">${a}</th><td style="text-align:right;padding:4px 0;border-bottom:1px solid var(--casebook-border);">${b}</td></tr>`).join('')}
    </table>
    <button type="button" data-pay style="${BTN}font-weight:600;margin-top:10px;">Pay £42.00</button>
    <div data-stage style="margin-top:10px;min-height:72px;display:flex;align-items:center;gap:10px;font-size:13px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const stage = $('[data-stage]');
  const out = $('[data-out]');

  $('[data-pay]').addEventListener('click', () => {
    const waitMs = Math.round((kb * 8 * 1024) / KBPS);
    stage.innerHTML = fixed ? '' : '<span>Payment confirmed. Loading the animation…</span>';
    const show = () => {
      stage.innerHTML = `${CHECK_SVG}<span>Payment confirmed.</span>`;
      out.innerHTML = fixed
        ? `<strong style="color:${OK};">The check drew straight away</strong> from ${CSS_BYTES} bytes already in the page${PRM ? ', shown complete because reduced motion is on' : ''}.`
        : `<strong style="color:${BAD};">${(waitMs / 1000).toFixed(1)} s</strong> before the check could start: ${kb.toFixed(1)} KB to download at a simulated ${KBPS / 1000} Mbps, for a half-second tick.`;
    };
    if (fixed) show(); else setTimeout(show, Math.min(waitMs, 2500));
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
