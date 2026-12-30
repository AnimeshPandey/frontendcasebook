import { wireToggleDemo } from './_demo-utils.js';

const CHANGES = [
  ['Swap the date library', -60],
  ['Add a settings page', 4],
  ['Add a chart library', 14],
  ['Add a text editor', 25],
  ['Add an animation package', 22],
];
const SLACK = 5;

const draw = (vp, ratchet) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">The bundle is 290 kB and CI fails above the ceiling. Merge the five changes one at a time.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-merge>Merge the next change</button></p>
    <ol class="dk-mt-8 dk-fs-13 dk-lh-15" data-log></ol>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>Size 290 kB, ceiling 300 kB.</strong></p>`;
  const merge = vp.querySelector('[data-merge]');
  const log = vp.querySelector('[data-log]');
  const status = vp.querySelector('[data-state]');
  let size = 290;
  let ceiling = 300;
  let next = 0;
  let stopped = 0;
  merge.addEventListener('click', () => {
    const [name, delta] = CHANGES[next];
    const proposed = size + delta;
    const passed = proposed <= ceiling;
    if (passed) size = proposed;
    else stopped += 1;
    if (ratchet) ceiling = Math.min(ceiling, size + SLACK);
    const item = document.createElement('li');
    item.textContent = `${name}: ${proposed} kB, ${passed ? 'passed' : 'stopped by CI'}.`;
    log.append(item);
    next += 1;
    status.textContent = `Size ${size} kB, ceiling ${ceiling} kB.`;
    if (next === CHANGES.length) {
      merge.disabled = true;
      status.textContent += stopped ? ` ${stopped} changes had to explain themselves.` : ' Every check was green.';
      status.className = stopped ? 'dk-ok' : 'dk-bad';
    }
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
