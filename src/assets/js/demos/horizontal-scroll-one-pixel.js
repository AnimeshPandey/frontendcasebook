import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  function setup(vp, width) {
    vp.innerHTML = `<div class="dk-p-16">
<div class="dk-overflow-x-auto dk-border dk-r-8 dk-bg-surface" role="region" aria-label="Small demo page" tabindex="0">
  <div class="dk-border-box dk-p-24-12 dk-bg-accent dk-on-accent dk-fs-13 dk-fw-700" style="width:${width};">Banner: width ${width.replace('calc(100% + 15px)', '100% + 15px')}</div>
  <p class="dk-m-0 dk-p-12 dk-fs-13 dk-muted">The rest of the page fits.</p>
</div>
<p class="dk-m-t10 dk-fs-12 dk-ink" data-out></p></div>`;
    const page = vp.querySelector('[role="region"]');
    const extra = page.scrollWidth - page.clientWidth;
    vp.querySelector('[data-out]').textContent = `scrollWidth ${page.scrollWidth}, clientWidth ${page.clientWidth}: ${extra > 0 ? `${extra}px sticks out` : 'nothing sticks out'}`;
  }
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'calc(100% + 15px)'),
    renderFixed: (vp) => setup(vp, '100%'),
  });
}
