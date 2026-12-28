import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// A model of the permission, so the demo never asks your browser for anything.
export function createPermission() {
  let state = 'default';
  return {
    get state() { return state; },
    answer(value) { if (state === 'default') state = value; },
  };
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    const permission = createPermission();
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">shop.example: walking boots, size 42, out of stock (a model, nothing is really asked)</p>
      <div class="dk-mt-8" data-prompt></div>
      <div class="dk-mt-8">${btn('Tell me when it is back', 'data-notify', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const prompt = vp.querySelector('[data-prompt]');
    const out = vp.querySelector('[data-out]');
    // The browser's own prompt. A page cannot add its reason to it.
    const ask = () => {
      prompt.innerHTML = `<div class="dk-p-12 dk-border dk-r-8" data-browser-prompt>
        <p class="dk-m-0 dk-fs-13 dk-lh-15"><strong>shop.example wants to send you notifications.</strong></p>
        <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Block', 'data-block')}${btn('Allow', 'data-allow')}</div>
      </div>`;
      const close = (value, message) => {
        permission.answer(value);
        prompt.textContent = '';
        out.innerHTML = message;
      };
      prompt.querySelector('[data-block]').addEventListener('click', () => close('denied', 'Blocked.'));
      prompt.querySelector('[data-allow]').addEventListener('click', () => close('granted', '<strong class="dk-ok">Notifications are on.</strong>'));
    };
    // The site's own panel: it gives the reason, and "Not now" costs nothing.
    const explain = () => {
      prompt.innerHTML = `<div class="dk-p-12 dk-border dk-r-8">
        <p class="dk-m-0 dk-fs-13 dk-lh-15">We will send one message when size 42 is back.</p>
        <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Not now', 'data-later')}${btn('Continue', 'data-continue')}</div>
      </div>`;
      prompt.querySelector('[data-later]').addEventListener('click', () => {
        prompt.textContent = '';
        out.textContent = 'Nothing was asked. You can still choose this later.';
      });
      prompt.querySelector('[data-continue]').addEventListener('click', ask);
    };
    vp.querySelector('[data-notify]').addEventListener('click', () => {
      if (permission.state === 'granted') out.innerHTML = '<strong class="dk-ok">You will be told when size 42 is back.</strong>';
      else if (permission.state === 'denied') out.innerHTML = '<strong class="dk-bad">The site cannot ask again. You would have to change it in the browser settings.</strong>';
      else if (fixed) explain();
      else ask();
    });
    // The broken page asks as soon as it opens, before the visitor knows why.
    if (!fixed) ask();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
