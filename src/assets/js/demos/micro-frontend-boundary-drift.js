import { wireToggleDemo } from './_demo-utils.js';

function panel(label, radius, pad) {
  return `<div class="dk-flex-1 dk-p-12 dk-border-dashed dk-r-8">
<p class="dk-fs-11 dk-tt-uppercase dk-ls-06em dk-faint dk-m-b8">${label}</p>
<button type="button" style="padding:${pad}px 14px;border-radius:${radius}px;border:1px solid var(--casebook-border);background:var(--casebook-surface);font-size:12px;cursor:pointer;">Action</button></div>`;
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken(vp) {
      vp.innerHTML = `<div class="dk-p-16 dk-flex dk-gap-10">${panel('Checkout (DS v2)', 4, 8)}${panel('Catalog (DS v3)', 8, 12)}</div>`;
    },
    renderFixed(vp) {
      vp.innerHTML = `<div class="dk-p-16 dk-flex dk-gap-10">${panel('Checkout (shared DS v3)', 8, 12)}${panel('Catalog (shared DS v3)', 8, 12)}</div>`;
    },
  });
}
