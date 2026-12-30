import { wireToggleDemo } from './_demo-utils.js';

// The reply from the basket service: one quantity is a string.
const REPLY = '[{"name":"Tea","qty":"1"},{"name":"Mugs","qty":2}]';

const isLine = (line) => typeof line === 'object' && line !== null && typeof line.name === 'string' && typeof line.qty === 'number';

const draw = (vp, checked) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">The service replies:</p>
    <pre class="case-code" tabindex="0"><code data-reply></code></pre>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-load>Load the basket</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  vp.querySelector('[data-reply]').textContent = REPLY;
  const status = vp.querySelector('[data-state]');
  vp.querySelector('[data-load]').addEventListener('click', () => {
    const lines = JSON.parse(REPLY);
    if (checked && !(Array.isArray(lines) && lines.every(isLine))) {
      status.textContent = 'The basket could not be read: a quantity is not a number.';
      status.className = 'dk-ok';
      return;
    }
    const total = lines.reduce((sum, line) => sum + line.qty, 0);
    status.textContent = `Items in your basket: ${total}`;
    status.className = 'dk-bad';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
