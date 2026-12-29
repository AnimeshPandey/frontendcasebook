import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export function play({ drain, stillRouted }) {
  const steps = ['A request is being handled.', 'A release starts. The platform sends SIGTERM.'];
  if (!drain) {
    steps.push('The process exits at once. The open request is cut off.');
    if (stillRouted) steps.push('A new request arrives for it and is refused.');
  } else {
    steps.push('The open request finishes, marked Connection: close.');
    if (stillRouted) steps.push('A new request arrives during the delay. It is answered and marked the same way.');
    steps.push('The server stops listening and exits.');
  }
  const failed = drain ? 0 : stillRouted ? 2 : 1;
  return { steps, failed };
}

export function initDemo(root) {
  let routed = true;
  let drain = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="routed" checked> <span>Traffic is still being routed here</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'routed') return;
        routed = event.target.checked;
        draw(vp);
      });
    }
    const { steps, failed } = play({ drain, stillRouted: routed });
    const summary = failed ? `Callers who saw an error: ${failed}.` : 'Every caller got an answer.';
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, failed ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { drain = false; draw(vp); },
    renderFixed: (vp) => { drain = true; draw(vp); },
  });
}
