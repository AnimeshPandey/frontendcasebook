import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const HOLD = 600; // seconds: a ten minute seat hold

// Chrome's rule for a loaded, hidden, silent page with a chained timer:
// about one tick a second for one minute, then about one tick a minute.
export function ticksWhileHidden(seconds) {
  return Math.min(seconds, 60) + Math.floor(Math.max(0, seconds - 60) / 60);
}

export function remaining(awaySeconds, fromDeadline) {
  const passed = fromDeadline ? awaySeconds : ticksWhileHidden(awaySeconds);
  return Math.max(0, HOLD - passed);
}

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">Your seats are held for 10:00. You switch to another tab to fetch your card. This replays Chrome's rule for hidden tabs, so you do not have to wait.</p>
      <div class="dk-mt-8">${[1, 5, 9].map((m) => btn(`Away ${m} min`, `data-away="${m}"`)).join(' ')}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    for (const b of vp.querySelectorAll('button[data-away]')) {
      b.addEventListener('click', () => {
        const minutes = Number(b.dataset.away);
        const shown = remaining(minutes * 60, fixed);
        const real = remaining(minutes * 60, true);
        vp.querySelector('[data-out]').innerHTML = `The page shows <strong>${clock(shown)}</strong>. The server has <strong>${clock(real)}</strong> left.<br>${shown === real
          ? '<strong class="dk-ok">They agree.</strong>'
          : `<strong class="dk-bad">The page is ${clock(shown - real)} behind.</strong>`}`;
      });
    }
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
