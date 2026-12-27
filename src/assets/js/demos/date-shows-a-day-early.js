import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const STORED = '2026-12-27';
export const ZONES = [['America/New_York', 'New York'], ['Asia/Kolkata', 'Kolkata'], ['Pacific/Auckland', 'Auckland']];

// Broken: the string becomes midnight UTC and is then read on the reader's clock.
// Fixed: a calendar date is read back in the same zone it was written in, so the day cannot move.
export function shownDate(value, zone, fixed) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: fixed ? 'UTC' : zone }).format(new Date(value));
}

export function initDemo(root) {
  let zone = ZONES[0][0];
  let fixed = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">The server stores a due date: <code>"${STORED}"</code>. Choose where the customer is.</p>
        <div role="group" aria-label="Customer's time zone" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${ZONES.map(([id, name]) => btn(name, `data-zone="${id}"`)).join('')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-zone]');
        if (!button) return;
        zone = button.dataset.zone;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-zone]')) {
      const on = button.dataset.zone === zone;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const name = ZONES.find(([id]) => id === zone)[1];
    const shown = shownDate(STORED, zone, fixed);
    const right = shown.startsWith('27');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">A customer in ${name} sees: <strong class="${right ? 'dk-ok' : 'dk-bad'}">due ${shown}</strong></p>
      <p class="dk-m-t6 dk-break-word"><code>new Intl.DateTimeFormat('en-GB', { timeZone: '${fixed ? 'UTC' : zone}' })</code></p>
      <p class="dk-m-t6">${right ? 'The same day that was stored.' : 'One day early. The stored string says 27.'}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { fixed = false; draw(vp); },
    renderFixed: (vp) => { fixed = true; draw(vp); },
  });
}
