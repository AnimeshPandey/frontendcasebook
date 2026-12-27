import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// Logs a cart, then applies a discount to the same object.
// Returns what you read when you open the logged line afterwards.
export function run(snapshot) {
  const logged = [];
  const log = (value) => logged.push(snapshot ? structuredClone(value) : value);
  const cart = { items: 1, total: 100 };
  log(cart);
  cart.total -= 10;
  return { atLogTime: 100, opened: logged[0] };
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <pre class="case-code dk-fs-13"><code>const cart = { items: 1, total: 100 };
console.log(${fixed ? 'structuredClone(cart)' : 'cart'});
cart.total -= 10; // the discount</code></pre>
      <p class="dk-m-0 dk-fs-13 dk-lh-15">This stands in for the console: it keeps what was logged and reads it when you open the line.</p>
      <div class="dk-mt-8">${btn('Open the logged line', 'data-open', true)}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('button[data-open]').addEventListener('click', () => {
      const { opened } = run(fixed);
      vp.querySelector('[data-out]').innerHTML = `<code class="dk-break-all">${JSON.stringify(opened)}</code><br>${opened.total === 100
        ? '<strong class="dk-ok">The value at the time of the log.</strong>'
        : '<strong class="dk-bad">The value after the discount, under a line written before it.</strong>'}`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
