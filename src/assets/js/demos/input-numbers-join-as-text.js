import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// Money is added in whole paise, so 0.1 and 0.2 come to 0.3.
const paise = (input) => Math.round(input.valueAsNumber * 100);

export function total(price, delivery, fixed) {
  if (!fixed) return price.value + delivery.value;
  const sum = (paise(price) + paise(delivery)) / 100;
  return Number.isNaN(sum) ? null : sum;
}

export function initDemo(root) {
  const field = (id, label, value) => `<div class="dk-mt-8"><label class="dk-block dk-fs-13" for="${id}">${label}</label><input class="dk-w-full dk-border-box dk-fs-16 dk-p-8-10 dk-border dk-r-8 dk-bg dk-ink" id="${id}" type="number" inputmode="decimal" value="${value}"></div>`;
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      ${field('cbk-sum-price', 'Price in rupees', 5)}
      ${field('cbk-sum-delivery', 'Delivery in rupees', 10)}
      <div class="dk-mt-10">${btn('Add them', 'data-add', true)}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('button[data-add]').addEventListener('click', () => {
      const price = vp.querySelector('#cbk-sum-price');
      const delivery = vp.querySelector('#cbk-sum-delivery');
      const sum = total(price, delivery, fixed);
      const right = (paise(price) + paise(delivery)) / 100;
      vp.querySelector('[data-out]').innerHTML = sum === null
        ? '<strong class="dk-ok">Enter both numbers.</strong>'
        : String(sum) === String(right)
          ? `<strong class="dk-ok">Total: ₹${sum}</strong>`
          : `<strong class="dk-bad">Total: ₹${sum}. The two texts were joined or an empty box was skipped.</strong>`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
