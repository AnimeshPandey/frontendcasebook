import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const TOTAL = 100;
const BAD = 37;
const GIVE_UP_WATCHING = 1000; // attempts after which we stop the simulation

/** A worker over a hundred invoices. Invoice 37 fails: always, or only its first two tries. */
export function play({ limit, passing = false }) {
  const queue = Array.from({ length: TOTAL }, (_, i) => ({ n: i + 1, tries: 0 }));
  let sent = 0;
  let aside = 0;
  let attempts = 0;
  while (queue.length && attempts < GIVE_UP_WATCHING) {
    const job = queue[0];
    attempts++;
    job.tries++;
    const fails = job.n === BAD && (!passing || job.tries <= 2);
    if (!fails) {
      queue.shift();
      sent++;
    } else if (limit) {
      queue.shift();
      if (job.tries < 3) queue.push(job);
      else aside++;
    }
    // Without a limit the failed job stays at the front.
  }
  return { sent, aside, waiting: queue.length, attempts };
}

export function initDemo(root) {
  let passing = false;
  let limit = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="passing"> <span>The fault passes after two tries</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'passing') return;
        passing = event.target.checked;
        draw(vp);
      });
    }
    const r = play({ limit, passing });
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">Invoices sent: <strong>${r.sent} of ${TOTAL}</strong></p>
      <p class="dk-m-0">Set aside: <strong>${r.aside}</strong>. Still waiting: <strong>${r.waiting}</strong>. Attempts made: <strong>${r.attempts}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${r.waiting === 0 ? status('The queue is empty.', 'ok') : status(`Stuck on invoice ${BAD}.`, 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { limit = false; draw(vp); },
    renderFixed: (vp) => { limit = true; draw(vp); },
  });
}
