import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export function play({ shipped, closed = true, included = false }) {
  if (shipped) {
    if (!included) {
      return {
        log: ['Deploy. The new pod loads the model at start.', 'The model file is not in the release. The start fails and names the file.', 'The pod is never ready. The rollout stops and old pods keep serving.'],
        health: 'never passed', search: 'answered by the old release', noticed: 'during the deploy',
      };
    }
    return {
      log: ['Deploy. The new pod loads the model from the release.', 'It embeds one test line, then reports ready.', 'First search. The answer comes back at once.'],
      health: 'passed, with the model loaded', search: 'answered', noticed: 'nothing to notice',
    };
  }
  const log = ['Deploy. The pod starts and reports healthy. No model is loaded yet.'];
  if (included) {
    log.push('First search. The model is read from the release.', 'The answer comes back.');
    return { log, health: 'passed, without a model', search: 'answered', noticed: 'nothing to notice' };
  }
  if (closed) {
    log.push('First search. The service asks a public hub for the model.', 'The network has no way out. The request waits, then fails.');
    return { log, health: 'passed, without a model', search: 'failed', noticed: 'by the first user' };
  }
  log.push('First search. The service downloads the model, which takes a while.', 'The answer comes back, and a copy stays on disk.');
  return { log, health: 'passed, without a model', search: 'answered, slowly the first time', noticed: 'nothing to notice' };
}

export function initDemo(root) {
  const flags = { closed: true, included: false };
  let shipped = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="closed" checked> <span>The network has no way out</span></label></div>
        <div><label class="dk-check"><input type="checkbox" data-flag="included"> <span>The model file is in the release</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!(flag in flags)) return;
        flags[flag] = event.target.checked;
        draw(vp);
      });
    }
    const { log, health, search, noticed } = play({ shipped, ...flags });
    const verdict = noticed === 'by the first user' ? status('A user found the problem.', 'bad')
      : noticed === 'during the deploy' ? status('The deploy found the problem. No user saw it.', 'ok')
        : flags.included ? status('The file was in the release, so the network made no difference.', 'ok')
          : status('It works here, which proves nothing about a closed network.', 'warn');
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${log.map((line) => `<li>${line}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10">Health check. <strong>${health}</strong></p>
      <p class="dk-m-0 dk-mt-10">First search. <strong>${search}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${verdict}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { shipped = false; draw(vp); },
    renderFixed: (vp) => { shipped = true; draw(vp); },
  });
}
