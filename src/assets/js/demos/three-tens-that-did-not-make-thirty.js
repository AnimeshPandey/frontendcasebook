import { wireToggleDemo } from './_demo-utils.js';

const TYPED = '10, 10, 10';

export function initDemo(root) {
  const draw = (vp, oneArgument) => {
    const parts = TYPED.split(', ');
    // map passes the item, its index and the array. parseInt reads the second as the base.
    const numbers = oneArgument ? parts.map((text) => Number.parseInt(text, 10)) : parts.map(Number.parseInt);
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">Quantities typed: <code>${TYPED}</code></p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15">Read as: <strong data-read></strong></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    vp.querySelector('[data-read]').textContent = numbers.join(', ');
    const total = numbers.reduce((sum, n) => sum + n, 0);
    const state = vp.querySelector('[data-state]');
    state.textContent = `Order total: ${total} items`;
    state.className = total === 30 ? 'dk-ok' : 'dk-bad';
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
