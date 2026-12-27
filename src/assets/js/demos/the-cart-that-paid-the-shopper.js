import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const PRICES = { mug: 12, teapot: 40 };
export const START = { mug: 1, teapot: 1 };
export const MAX = 5;

export const CALLS = {
  more: { label: 'Add 2 mugs', input: { sku: 'mug', quantity: 2 } },
  minus: { label: 'Add -3 mugs', input: { sku: 'mug', quantity: -3 } },
  text: { label: 'Add "2" mugs', input: { sku: 'mug', quantity: '2' } },
  limit: { label: 'Add 5 mugs', input: { sku: 'mug', quantity: 5 } },
  unknown: { label: 'Add a kettle', input: { sku: 'kettle', quantity: 1 } },
};

const trust = (input, cart) => {
  cart[input.sku] = (cart[input.sku] ?? 0) + input.quantity;
  return { ok: true, message: 'Added.' };
};

function check(input, cart) {
  const { sku, quantity } = input ?? {};
  if (typeof sku !== 'string' || !Object.hasOwn(PRICES, sku)) {
    return { ok: false, message: `Unknown product. Use one of: ${Object.keys(PRICES).join(', ')}.` };
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX) {
    return { ok: false, message: `Quantity must be a whole number from 1 to ${MAX}. To take items out, use remove_from_cart.` };
  }
  const next = (cart[sku] ?? 0) + quantity;
  if (next > MAX) return { ok: false, message: `The limit is ${MAX} of one item and the cart has ${next - quantity}.` };
  return trust(input, cart);
}

export function runCall(key, checked) {
  const cart = { ...START };
  const reply = (checked ? check : trust)(CALLS[key].input, cart);
  const total = Object.entries(cart).reduce((sum, [sku, n]) => sum + PRICES[sku] * n, 0);
  // an order is sane when every line is a real product, in a whole quantity from 1 to the limit
  const sane = Object.entries(cart).every(([sku, n]) => Object.hasOwn(PRICES, sku) && Number.isInteger(n) && n > 0 && n <= MAX);
  return { cart, reply, total, sane };
}

export function initDemo(root) {
  let call = 'minus';
  let checked = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">The cart holds 1 mug ($12) and 1 teapot ($40). The tool's schema says <code>quantity</code> is a whole number from 1 to 5.</p>
        <div role="group" aria-label="What the agent sends" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(CALLS)
          .map(([key, c]) => btn(c.label, `data-call="${key}"`))
          .join('')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-call]');
        if (!button) return;
        call = button.dataset.call;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-call]')) {
      const on = button.dataset.call === call;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const { cart, reply, total, sane } = runCall(call, checked);
    const headline = !reply.ok
      ? status('Refused. The cart did not change.', 'warn')
      : sane
        ? status('Added. The order makes sense.', 'ok')
        : status('Added. The order now breaks a rule.', 'bad');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0 dk-break-word">Sent: <code>${JSON.stringify(CALLS[call].input)}</code></p>
      <p class="dk-m-t6" role="status">${headline}</p>
      <ul class="dk-m-t6">${Object.entries(cart).map(([sku, n]) => `<li>${sku}: ${n}</li>`).join('')}</ul>
      <p class="dk-m-t6 dk-break-word">Total: ${Number.isFinite(total) ? `$${total}` : 'not a number'}</p>
      <p class="dk-m-t6 dk-break-word">The tool answers: ${reply.message}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { checked = false; draw(vp); },
    renderFixed: (vp) => { checked = true; draw(vp); },
  });
}
