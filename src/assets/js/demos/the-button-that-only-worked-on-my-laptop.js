import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const VISITORS = {
  you: { label: 'You', who: 'You, on your laptop', state: 'available' },
  colleague: { label: 'Colleague', who: 'A colleague on a first visit', state: 'downloadable' },
  other: { label: 'Other browser', who: 'Someone in a browser without the API', state: null },
  full: { label: 'Full disk', who: 'Someone whose disk is nearly full', state: 'unavailable' },
};

const BROKEN = {
  available: { ok: true, text: 'A summary, made on the device.' },
  downloadable: { ok: false, text: 'A spinner. The model has to download before anything happens.' },
  null: { ok: false, text: 'ReferenceError: Summarizer is not defined.' },
  unavailable: { ok: false, text: 'create() rejects and nothing is shown.' },
};

export function outcome(key, fixed) {
  const { state } = VISITORS[key];
  if (!fixed) return BROKEN[state];
  return state === 'available' ? BROKEN.available : { ok: true, text: 'A summary, made by your server.' };
}

export function served(fixed) {
  return Object.keys(VISITORS).filter((key) => outcome(key, fixed).ok).length;
}

export function initDemo(root) {
  let key = 'you';
  let fixed = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">A button summarizes an article with the browser's built in model. Choose who presses it.</p>
        <div role="group" aria-label="Who presses the button" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(VISITORS)
          .map(([name, v]) => btn(v.label, `data-key="${name}"`))
          .join('')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-key]');
        if (!button) return;
        key = button.dataset.key;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-key]')) {
      const on = button.dataset.key === key;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const result = outcome(key, fixed);
    const total = served(fixed);
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">${VISITORS[key].who}. The model is ${VISITORS[key].state ?? 'not there at all'}.</p>
      <p class="dk-m-t6 dk-break-word" role="status">${status(result.text, result.ok ? 'ok' : 'bad')}</p>
      <p class="dk-m-t6">${total} of 4 visitors get a summary.</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { fixed = false; draw(vp); },
    renderFixed: (vp) => { fixed = true; draw(vp); },
  });
}
