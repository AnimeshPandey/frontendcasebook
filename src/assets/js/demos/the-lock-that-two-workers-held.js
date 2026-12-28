import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export function play({ fenced, pause = true }) {
  const log = [];
  let total = null;
  let newest = 0;
  let refused = false;
  const save = (worker, number, value) => {
    if (fenced && number < newest) {
      refused = true;
      log.push(`Worker ${worker} tries to save ${value} with number ${number}. Refused.`);
      return;
    }
    newest = number;
    total = value;
    log.push(`Worker ${worker} saves ${value}.`);
  };
  log.push('0s: A takes the lock, number 1, and reads 100.');
  if (!pause) save('A', 1, 100);
  else log.push('A pauses.');
  log.push('10s: the lock runs out.');
  log.push('12s: B takes the lock, number 2, and reads 120.');
  save('B', 2, 120);
  if (pause) {
    log.push('15s: A wakes and carries on.');
    save('A', 1, 100);
  }
  return { log, total, refused };
}

export function initDemo(root) {
  let pause = true;
  let fenced = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="pause" checked> <span>Worker A pauses past its lock</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'pause') return;
        pause = event.target.checked;
        draw(vp);
      });
    }
    const { log, total, refused } = play({ fenced, pause });
    let verdict = status('The newest total stands.', 'ok');
    if (refused) verdict = status('The old save was refused.', 'ok');
    if (total !== 120) verdict = status('An old total replaced the new one.', 'bad');
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${log.map((line) => `<li>${line}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10">Total in the store: <strong>${total}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${verdict}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { fenced = false; draw(vp); },
    renderFixed: (vp) => { fenced = true; draw(vp); },
  });
}
