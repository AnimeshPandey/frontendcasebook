import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export function play({ outbox, crash }) {
  const steps = ['Order 41 saved.'];
  if (outbox) steps.push('Event written to the outbox in the same transaction.');
  if (crash) steps.push('The process stops.');
  const told = outbox || !crash;
  if (outbox) steps.push(crash ? 'After the restart, the relay finds the unsent row and publishes it.' : 'The relay publishes it.');
  else if (!crash) steps.push('Event published.');
  else steps.push('After the restart, nothing is waiting to be sent.');
  steps.push(told ? 'The warehouse ships order 41.' : 'The warehouse never hears of order 41.');
  return { steps, told };
}

export function initDemo(root) {
  let crash = true;
  let outbox = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="crash" checked> <span>The process stops just after the save</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'crash') return;
        crash = event.target.checked;
        draw(vp);
      });
    }
    const { steps, told } = play({ outbox, crash });
    const summary = told ? 'The order will be shipped.' : 'A paid order that nothing will ship.';
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, told ? 'ok' : 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { outbox = false; draw(vp); },
    renderFixed: (vp) => { outbox = true; draw(vp); },
  });
}
