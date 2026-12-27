import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// A shop checks that what was paid matches what is owed: ₹0.10 + ₹0.20 against ₹0.30.
export function settle(inPaise) {
  const owed = inPaise ? 10 + 20 : 0.1 + 0.2;
  const paid = inPaise ? 30 : 0.3;
  return { owed, paid, matches: owed === paid };
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">Two items, ₹0.10 and ₹0.20. The customer pays ₹0.30. Amounts are kept in <strong>${fixed ? 'whole paise' : 'rupees with decimals'}</strong>.</p>
      <div class="dk-mt-8">${btn('Check the payment', 'data-check', true)}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('button[data-check]').addEventListener('click', () => {
      const { owed, paid, matches } = settle(fixed);
      vp.querySelector('[data-out]').innerHTML = `Owed: <code class="dk-break-all">${owed}</code> · paid: <code>${paid}</code><br>${matches
        ? '<strong class="dk-ok">Settled.</strong>'
        : '<strong class="dk-bad">Not settled: the two numbers differ.</strong>'}`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
