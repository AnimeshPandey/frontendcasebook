import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const sends = (event) => event.key === 'Enter';
export const sendsWhenDone = (event) => event.key === 'Enter' && !event.isComposing && event.keyCode !== 229;

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <label class="dk-fs-13">Message <input class="dk-min-h-44 dk-w-full" data-box value="とうき" lang="ja" autocomplete="off"></label>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Enter to choose the word', 'data-enter="pick"', true)} ${btn('Enter to send', 'data-enter="send"')}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Nothing sent.</p>`;
    const box = vp.querySelector('[data-box]');
    const out = vp.querySelector('[data-out]');
    box.addEventListener('keydown', (event) => {
      if (!(fixed ? sendsWhenDone : sends)(event)) {
        if (event.key === 'Enter') out.innerHTML = 'Word chosen, still writing. <strong class="dk-ok">Nothing sent.</strong>';
        return;
      }
      out.innerHTML = event.isComposing
        ? 'The half written message went out. <strong class="dk-bad">Sent too early.</strong>'
        : 'Sent. <strong class="dk-ok">The writer asked for it.</strong>';
    });
    for (const b of vp.querySelectorAll('button[data-enter]')) {
      b.addEventListener('click', () => {
        const isComposing = b.dataset.enter === 'pick';
        box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing }));
      });
    }
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
