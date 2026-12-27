import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// What React puts on screen for one child of a JSX expression.
export const onScreen = (child) => (child === false || child === true || child === null || child === undefined ? '' : String(child));

export function initDemo(root) {
  const draw = (vp, fixed) => {
    let count = 2;
    const paint = () => {
      const child = fixed ? count > 0 && `${count} in the cart. Checkout` : count && `${count} in the cart. Checkout`;
      const text = onScreen(child);
      vp.querySelector('[data-cart]').textContent = text;
      vp.querySelector('[data-out]').innerHTML = count > 0
        ? `The expression gives the checkout box. It shows.`
        : text === ''
          ? `The expression gives <code>false</code>. <strong class="dk-ok">Nothing shows.</strong>`
          : `The expression gives <code>0</code>. <strong class="dk-bad">A stray 0 is on the page.</strong>`;
    };
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15"><code class="dk-break-all">{${fixed ? 'count &gt; 0' : 'count'} &amp;&amp; &lt;Checkout /&gt;}</code></p>
      <div class="dk-mt-8">${btn('Remove one', 'data-step="-1"', true)} ${btn('Add one', 'data-step="1"')}</div>
      <p class="dk-mt-10 dk-fs-16" data-cart></p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    for (const b of vp.querySelectorAll('button[data-step]')) {
      b.addEventListener('click', () => { count = Math.max(0, count + Number(b.dataset.step)); paint(); });
    }
    paint();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
