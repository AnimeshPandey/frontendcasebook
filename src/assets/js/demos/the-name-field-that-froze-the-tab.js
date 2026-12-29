import { wireToggleDemo } from './_demo-utils.js';

const SLOW = /^(\w+\s?)*$/;
const FAST = /^(\w+(\s\w+)*\s?)?$/;

const draw = (vp, pattern) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">The pattern: <code class="dk-break">${pattern.source}</code></p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-run>Time the check</button></p>
    <ul class="dk-mt-8 dk-fs-13 dk-lh-15" data-rows aria-label="Time for each length"></ul>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const rows = vp.querySelector('[data-rows]');
  const status = vp.querySelector('[data-state]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const times = [16, 18, 20, 22].map((length) => {
      // Letters and then one character the pattern cannot accept.
      const text = `${'a'.repeat(length)}!`;
      const start = performance.now();
      pattern.test(text);
      return [length, performance.now() - start];
    });
    rows.innerHTML = times.map(([length, ms]) => `<li>${length} letters and a !: ${ms.toFixed(1)} ms</li>`).join('');
    const longest = times[times.length - 1][1];
    if (pattern === FAST) {
      status.textContent = longest < 5 ? 'Every length took under 5 ms.' : `The longest took ${longest.toFixed(1)} ms.`;
      status.className = 'dk-ok';
    } else {
      // Some engines stop after a fixed number of steps, so read the growth, do not assume it.
      status.textContent = longest > times[2][1] * 2
        ? `The longest took ${longest.toFixed(1)} ms. Two more letters take about four times as long.`
        : `The longest took ${longest.toFixed(1)} ms. This browser gave up early, so the times stop growing.`;
      status.className = 'dk-bad';
    }
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, SLOW),
    renderFixed: (vp) => draw(vp, FAST),
  });
}
