import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const NAMES = ['Zoya', 'Álvaro', 'Émile', 'amit', 'Bina'];
const collator = new Intl.Collator('en');

export const byCodeUnit = (names) => [...names].sort();
export const byLanguage = (names) => [...names].sort(collator.compare);

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15"><code class="dk-break-all">${fixed ? 'names.sort(new Intl.Collator(&#39;en&#39;).compare)' : 'names.sort()'}</code></p>
      <div class="dk-mt-8">${btn('Sort customers', 'data-sort', true)}</div>
      <p class="dk-mt-10 dk-fs-14 dk-lh-18" data-list>${NAMES.join(', ')}</p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('[data-sort]').addEventListener('click', () => {
      const sorted = (fixed ? byLanguage : byCodeUnit)(NAMES);
      vp.querySelector('[data-list]').textContent = sorted.join(', ');
      vp.querySelector('[data-out]').innerHTML = sorted[0] === 'Álvaro'
        ? `First is Álvaro, last is ${sorted.at(-1)}. <strong class="dk-ok">A to Z.</strong>`
        : `First is ${sorted[0]}, last is ${sorted.at(-1)}. <strong class="dk-bad">Some names are filed after Z.</strong>`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
