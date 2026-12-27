import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// A small model of the rule: an effect runs again when a dependency is not the
// same value as last time, and this effect sets state, which renders again.
export function countRuns(makeDependency, limit = 50) {
  let previous;
  let runs = 0;
  for (let render = 0; render < limit; render++) {
    const next = makeDependency();
    if (render > 0 && Object.is(previous, next)) break;
    previous = next;
    runs += 1;
  }
  return runs;
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">An effect stores a new list in state. Its dependency is <code>${fixed ? "status, a string" : '{ status }, an object made while rendering'}</code>.</p>
      <div class="dk-mt-8">${btn('Render the list', 'data-run', true)}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('button[data-run]').addEventListener('click', () => {
      const runs = countRuns(fixed ? () => 'open' : () => ({ status: 'open' }));
      vp.querySelector('[data-out]').innerHTML = runs > 1
        ? `<strong class="dk-bad">The effect ran ${runs} times and was still going when the model stopped it.</strong>`
        : '<strong class="dk-ok">The effect ran once, and the list settled.</strong>';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
