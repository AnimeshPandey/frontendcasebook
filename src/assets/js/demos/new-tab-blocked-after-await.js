import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const ALLOWED = 5; // seconds this replay keeps a click "active"

// Would a new tab open? A browser allows it only while the click is recent.
export function opensTab(serverSeconds, openFirst) {
  return openFirst || serverSeconds <= ALLOWED;
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">"View receipt" asks the server for a link, then opens it in a new tab. This replay keeps a click active for ${ALLOWED} seconds, so you do not have to wait. Real browsers choose their own time.</p>
      <div class="dk-mt-8">${btn('Server takes 1 second', 'data-wait="1"')} ${btn('Server takes 8 seconds', 'data-wait="8"')}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    for (const b of vp.querySelectorAll('button[data-wait]')) {
      b.addEventListener('click', () => {
        const wait = Number(b.dataset.wait);
        const ok = opensTab(wait, fixed);
        const order = fixed ? 'click, open an empty tab, wait, send it to the receipt' : 'click, wait, open a tab';
        vp.querySelector('[data-out]').innerHTML = `Order: ${order}.<br>${ok
          ? '<strong class="dk-ok">The receipt opens.</strong>'
          : '<strong class="dk-bad">Blocked. Nothing opens and no error is thrown.</strong>'}`;
      });
    }
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
