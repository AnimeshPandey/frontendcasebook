import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const PRICES = [10.25, 10.25, 10.25];
const rupees = (paise) => (paise / 100).toFixed(2);

// Each line is rounded for the screen, and the total is added from the unrounded numbers.
export const floats = (prices) => {
  const tax = prices.map((p) => p * 0.18);
  return { lines: tax.map((t) => t.toFixed(2)), total: tax.reduce((a, b) => a + b, 0).toFixed(2) };
};

// Money in whole paise: round once per line, then add the rounded whole numbers.
export const paise = (prices) => {
  const tax = prices.map((p) => Math.round((Math.round(p * 100) * 18) / 100));
  return { lines: tax.map(rupees), total: rupees(tax.reduce((a, b) => a + b, 0)) };
};

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">18% tax on three items of ₹10.25 each.</p>
      <div class="dk-mt-8">${btn('Make the bill', 'data-bill', true)}</div>
      <div class="dk-mt-10 dk-fs-14 dk-lh-18" data-lines></div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('[data-bill]').addEventListener('click', () => {
      const bill = (fixed ? paise : floats)(PRICES);
      vp.querySelector('[data-lines]').innerHTML = bill.lines.map((l, i) => `<div>Item ${i + 1} tax: ₹${l}</div>`).join('') + `<div><strong>Total tax: ₹${bill.total}</strong></div>`;
      const added = rupees(bill.lines.reduce((a, l) => a + Math.round(Number(l) * 100), 0));
      vp.querySelector('[data-out]').innerHTML = added === bill.total
        ? `The lines add up to ₹${added}. <strong class="dk-ok">Same as the total.</strong>`
        : `The lines add up to ₹${added}. <strong class="dk-bad">The total says ₹${bill.total}.</strong>`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
