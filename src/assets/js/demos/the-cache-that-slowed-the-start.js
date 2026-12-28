import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const SIZES = [['A new user', 200], ['After a month', 6000], ['After a year', 60000]];
const SCREEN = 20; // records the first screen shows

// A stand-in for stored records: each one has to be parsed before use.
export function makeCache(count) {
  return new Map(Array.from({ length: count }, (_, i) => [i, JSON.stringify({ id: i, title: `Task ${i}`, done: i % 3 === 0 })]));
}

export function open(cache, all) {
  const keys = all ? [...cache.keys()] : [...cache.keys()].slice(0, SCREEN);
  const records = keys.map((key) => JSON.parse(cache.get(key)));
  return { read: records.length, shown: records.slice(0, SCREEN) };
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Open the app with a cache of this age (a model in memory, timed on your device)</p>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${SIZES.map(([label, count]) => btn(label, `data-size="${count}" aria-pressed="false"`)).join('')}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    for (const button of vp.querySelectorAll('[data-size]')) {
      button.addEventListener('click', () => {
        for (const other of vp.querySelectorAll('[data-size]')) other.setAttribute('aria-pressed', String(other === button));
        const cache = makeCache(Number(button.dataset.size));
        const start = performance.now();
        const { read } = open(cache, !fixed);
        const ms = performance.now() - start;
        vp.querySelector('[data-out]').innerHTML = `Records read before the first screen: <strong class="${read > SCREEN ? 'dk-bad' : 'dk-ok'}">${read.toLocaleString('en-US')}</strong>. Reading took ${ms.toFixed(1)} ms here. The screen shows ${SCREEN}.`;
      });
    }
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
