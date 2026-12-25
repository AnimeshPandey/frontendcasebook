import { wireToggleDemo } from './_demo-utils.js';

const ITEMS = ['Dashboard', 'Reports', 'Campaigns', 'Audience', 'Integrations', 'Templates', 'Settings', 'Help', 'Billing'];
const PRIMARY = ['Dashboard', 'Campaigns', 'Audience', 'Reports'];

const btn = (label) => `<button class="dk-btn" type="button" data-item="${label}">${label}</button>`;

export function initDemo(root) {
  function setup(vp, grouped) {
    const rest = ITEMS.filter((i) => !PRIMARY.includes(i));
    vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-12 dk-muted dk-m-b10">${grouped ? '4 items and a More menu.' : 'All 9 items.'} Find <strong>Audience</strong> and press it.</p>
<nav class="dk-flex dk-wrap dk-gap-8" aria-label="Demo">${(grouped ? PRIMARY : ITEMS).map(btn).join('')}${grouped ? `<button class="dk-btn" type="button" data-more aria-expanded="false" aria-controls="cbk-more">More</button>
<div class="dk-flex-basis-100pct" id="cbk-more" hidden><div class="dk-flex dk-wrap dk-gap-8">${rest.map(btn).join('')}</div></div>` : ''}</nav>
<p class="dk-m-t12 dk-min-h-1-4em dk-fs-12 dk-ink" role="status"></p></div>`;
    const out = vp.querySelector('[role="status"]');
    let start = performance.now();
    vp.querySelector('nav').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('more' in b.dataset) {
        const open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', String(open));
        vp.querySelector('#cbk-more').hidden = !open;
      } else if (b.dataset.item === 'Audience') {
        out.textContent = `Found it in ${((performance.now() - start) / 1000).toFixed(1)} seconds. The clock has started again.`;
        start = performance.now();
      } else out.textContent = `That was ${b.dataset.item}. Keep looking.`;
    });
  }
  wireToggleDemo(root, { renderBroken: (vp) => setup(vp, false), renderFixed: (vp) => setup(vp, true) });
}
