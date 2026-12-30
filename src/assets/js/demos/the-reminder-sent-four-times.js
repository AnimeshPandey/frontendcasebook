import { wireToggleDemo } from './_demo-utils.js';

// The person asked for no retries.
const misspelt = { retrys: 0, timeoutMs: 500 };
const spelt = { retries: 0, timeoutMs: 500 };

const attempts = (options) => 1 + (options.retries ?? 3);

const draw = (vp, settings) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">Settings for a payment reminder, meant to be sent once and never again. The server is slow and every attempt times out.</p>
    <pre class="case-code" tabindex="0"><code data-settings></code></pre>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-send>Send the reminder</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  vp.querySelector('[data-settings]').textContent = `const settings = ${JSON.stringify(settings)};`;
  const status = vp.querySelector('[data-state]');
  vp.querySelector('[data-send]').addEventListener('click', () => {
    const count = attempts(settings);
    status.textContent = count === 1 ? 'The reminder was attempted 1 time.' : `The reminder was attempted ${count} times.`;
    status.className = count === 1 ? 'dk-ok' : 'dk-bad';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, misspelt),
    renderFixed: (vp) => draw(vp, spelt),
  });
}
