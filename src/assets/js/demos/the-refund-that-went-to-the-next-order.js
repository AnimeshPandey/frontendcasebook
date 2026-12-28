import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// What the server sends: the same order, with its id as a number or as a string.
export const asNumber = '{"id": 9007199254740993, "total": 40}';
export const asString = '{"id": "9007199254740993", "total": 40}';

export function refundUrl(json) {
  const order = JSON.parse(json);
  return `/orders/${order.id}/refund`;
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    const sent = fixed ? asString : asNumber;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">The server sends</p>
      <pre class="dk-mt-8 dk-fs-13 dk-break" data-sent></pre>
      <div class="dk-mt-8">${btn('Refund this order', 'data-refund', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15 dk-break" role="status" data-out></p>`;
    const pre = vp.querySelector('[data-sent]');
    pre.textContent = sent;
    pre.style.whiteSpace = 'pre-wrap';
    vp.querySelector('[data-refund]').addEventListener('click', () => {
      const url = refundUrl(sent);
      const right = url.includes('9007199254740993');
      vp.querySelector('[data-out]').innerHTML = `The page calls <strong class="${right ? 'dk-ok' : 'dk-bad'}">${url}</strong>. ${right ? 'The right order.' : 'A different order.'}`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
