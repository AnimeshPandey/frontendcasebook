import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const COPIES = 4;
const EVERY = 10; // seconds between checks
const FAILURES = 3;
const BOOT = 30; // seconds a restarted copy takes to start

export function play({ deep, slow = true }) {
  let failed = 0;
  let downUntil = 0;
  let restarts = 0;
  let ready = true; // the same check also decides whether a copy gets traffic
  const steps = [];
  for (let at = EVERY; at <= 90; at += EVERY) {
    if (at < downUntil) {
      steps.push({ at, serving: 0, note: 'still starting' });
      continue;
    }
    const ok = !deep || !(slow && at <= 70);
    failed = ok ? 0 : failed + 1;
    if (failed === FAILURES) {
      failed = 0;
      restarts += COPIES;
      downUntil = at + BOOT;
      ready = false;
      steps.push({ at, serving: 0, note: 'third failed check, all restart' });
      continue;
    }
    if (ok) ready = true;
    const note = ok ? 'check passes' : ready ? 'check fails' : 'started, but the check still fails';
    steps.push({ at, serving: ready ? COPIES : 0, note });
  }
  return { steps, restarts, down: steps.filter((step) => !step.serving).length * EVERY };
}

export function initDemo(root) {
  let slow = true;
  let deep = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="slow" checked> <span>The database is slow from 10 to 70 seconds</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'slow') return;
        slow = event.target.checked;
        draw(vp);
      });
    }
    const { steps, restarts, down } = play({ deep, slow });
    const outcome = down ? `${restarts} restarts, and nothing answered for ${down} seconds.` : 'No restarts. Every copy kept answering.';
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${steps.map((step) => `<li>${step.at} s: ${step.note}, ${step.serving} of ${COPIES} answering.</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10" role="status">${status(outcome, down ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { deep = true; draw(vp); },
    renderFixed: (vp) => { deep = false; draw(vp); },
  });
}
