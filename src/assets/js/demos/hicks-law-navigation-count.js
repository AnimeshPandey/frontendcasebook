import { wireToggleDemo } from './_demo-utils.js';

const ITEMS = ['Dashboard', 'Reports', 'Campaigns', 'Audience', 'Integrations', 'Templates', 'Settings', 'Help', 'Billing'];
const PRIMARY = ['Dashboard', 'Campaigns', 'Audience', 'Reports', 'Billing'];
const ROW = 'display:flex;flex-wrap:wrap;gap:8px;';

const btn = (label) => `<button class="dk-btn" type="button" data-item="${label}">${label}</button>`;

export function initDemo(root) {
  function setup(vp, grouped) {
    const rest = ITEMS.filter((i) => !PRIMARY.includes(i));
    vp.innerHTML = `<div style="padding:16px;">
<p style="font-size:12px;color:var(--casebook-ink-muted);margin:0 0 10px;">${grouped ? '5 items and a More menu.' : 'All 9 items.'} Find <strong>Billing</strong> and press it.</p>
<nav aria-label="Demo" style="${ROW}">${(grouped ? PRIMARY : ITEMS).map(btn).join('')}${grouped ? `<button class="dk-btn" type="button" data-more aria-expanded="false" aria-controls="cbk-more">More</button>
<div id="cbk-more" hidden style="flex-basis:100%;"><div style="${ROW}">${rest.map(btn).join('')}</div></div>` : ''}</nav>
<p role="status" style="margin:12px 0 0;min-height:1.4em;font-size:12px;color:var(--casebook-ink);"></p></div>`;
    const out = vp.querySelector('[role="status"]');
    let start = performance.now();
    vp.querySelector('nav').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('more' in b.dataset) {
        const open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', String(open));
        vp.querySelector('#cbk-more').hidden = !open;
      } else if (b.dataset.item === 'Billing') {
        out.textContent = `Found it in ${((performance.now() - start) / 1000).toFixed(1)} seconds. The clock has started again.`;
        start = performance.now();
      } else out.textContent = `That was ${b.dataset.item}. Keep looking.`;
    });
  }
  wireToggleDemo(root, { renderBroken: (vp) => setup(vp, false), renderFixed: (vp) => setup(vp, true) });
}
