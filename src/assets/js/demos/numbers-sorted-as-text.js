import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const PRICES = [9, 100, 25, 1000, 3];

export function byPrice(prices, fixed) {
  return fixed ? prices.toSorted((a, b) => a - b) : [...prices].sort();
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    let sorted = false;
    const paint = () => {
      const list = sorted ? byPrice(PRICES, fixed) : PRICES;
      vp.querySelector('[data-list]').innerHTML = list.map((n) => `<li>₹${n}</li>`).join('');
      vp.querySelector('[data-out]').innerHTML = !sorted
        ? 'Five prices, in the order they arrived.'
        : fixed
          ? '<strong class="dk-ok">Cheapest first.</strong>'
          : '<strong class="dk-bad">₹1000 comes before ₹25: compared as text.</strong>';
    };
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15"><code>${fixed ? 'prices.toSorted((a, b) =&gt; a - b)' : 'prices.sort()'}</code></p>
      <div class="dk-mt-8">${btn('Sort by price', 'data-sort', true)}</div>
      <ul class="dk-mt-10 dk-fs-13 dk-lh-15" data-list></ul>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('button[data-sort]').addEventListener('click', () => { sorted = true; paint(); });
    paint();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
