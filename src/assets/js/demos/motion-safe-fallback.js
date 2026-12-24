import { wireToggleDemo } from './_demo-utils.js';

const box = (animated) => `<div class="dk-w-80 dk-h-80 dk-bg-accent dk-r-8 dk-m-12-0" style="${animated ? 'animation:cbk-slide 1.2s ease infinite alternate;' : ''};"></div>
<style>@keyframes cbk-slide{from{transform:translateX(0)}to{transform:translateX(40px)}}</style>
<p class="dk-fs-11 dk-faint">Toggle OS "Reduce motion" to compare.</p>`;

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken(vp) {
      vp.innerHTML = `<div class="dk-p-16"><p class="dk-fs-11 dk-m-b6">Animation always runs:</p>${box(true)}</div>`;
    },
    renderFixed(vp) {
      vp.innerHTML = `<div class="dk-p-16"><p class="dk-fs-11 dk-m-b6">Wrapped in <code>@media (prefers-reduced-motion: no-preference)</code>. Static when PRM on.</p>
<style>@media (prefers-reduced-motion: no-preference){@keyframes cbk-slide{from{transform:translateX(0)}to{transform:translateX(40px)}}.cbk-anim{animation:cbk-slide 1.2s ease infinite alternate;}}</style>
<div class="cbk-anim dk-w-80 dk-h-80 dk-bg-accent dk-r-8 dk-m-12-0"></div>
<p class="dk-fs-11 dk-faint">With Reduce Motion: no slide.</p></div>`;
    },
  });
}
