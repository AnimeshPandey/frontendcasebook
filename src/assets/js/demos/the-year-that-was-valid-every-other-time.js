import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const shared = () => /^\d{4}$/g;
export const plain = () => /^\d{4}$/;

export function initDemo(root) {
  const draw = (vp, fixed) => {
    // One expression, made once and reused, as a module constant would be.
    const year = fixed ? plain() : shared();
    let checks = 0;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Is this a four digit year?</p>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8"><input type="text" value="2027" data-value aria-label="Year">${btn('Check', 'data-check', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const input = vp.querySelector('[data-value]');
    vp.querySelector('[data-check]').addEventListener('click', () => {
      const from = year.lastIndex;
      const valid = year.test(input.value);
      checks += 1;
      vp.querySelector('[data-out]').innerHTML = `Check ${checks}: <strong class="${valid ? 'dk-ok' : 'dk-bad'}">${valid ? 'valid' : 'not valid'}</strong> (search started at ${from}).`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
