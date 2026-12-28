import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export function initDemo(root) {
  const draw = (vp, fixed) => {
    // Stands in for window, so the demo does not leave the page you are reading.
    const page = new EventTarget();
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Checkout page</p>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Pay now', 'data-pay', true)} ${btn('Go to bank, then press Back', 'data-back')}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Ready.</p>`;
    const pay = vp.querySelector('[data-pay]');
    const out = vp.querySelector('[data-out]');
    const ready = () => { pay.disabled = false; pay.textContent = 'Pay now'; };
    pay.addEventListener('click', () => {
      pay.disabled = true;
      pay.textContent = 'Sending…';
      out.textContent = 'Leaving for the bank.';
    });
    if (fixed) page.addEventListener('pageshow', (event) => { if (event.persisted) ready(); });
    vp.querySelector('[data-back]').addEventListener('click', () => {
      // The same page comes back from memory: no reload and no load event.
      page.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      out.innerHTML = pay.disabled
        ? 'You are back. <strong class="dk-bad">The button still says Sending.</strong>'
        : 'You are back. <strong class="dk-ok">The button works again.</strong>';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
