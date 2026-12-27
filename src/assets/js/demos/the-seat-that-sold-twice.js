import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

// The order of events for two requests. `apart` means Sam presses after Noor has finished.
export function play({ constraint, apart = false, forUpdate = false }) {
  const stored = [];
  const steps = [];
  const read = `SELECT${forUpdate ? ' … FOR UPDATE' : ''}`;
  const look = (who) => {
    steps.push([who, `${read} finds ${stored.length ? 'a booking' : 'nothing'}`]);
    return stored.length === 0;
  };
  const insert = (who) => {
    if (constraint && stored.length) {
      steps.push([who, 'INSERT … ON CONFLICT DO NOTHING adds no row']);
      steps.push([who, 'is told "taken"']);
      return;
    }
    stored.push(who);
    steps.push([who, constraint ? 'INSERT adds the row' : 'INSERT']);
    steps.push([who, 'is told "booked"']);
  };
  const whole = (who) => {
    if (constraint) insert(who);
    else if (look(who)) insert(who);
    else steps.push([who, 'is told "taken"']);
  };
  if (constraint && !apart) {
    stored.push('Noor');
    steps.push(['Noor', 'INSERT adds the row, not yet committed']);
    steps.push(['Sam', 'INSERT waits for Noor to commit']);
    steps.push(['Noor', 'is told "booked"']);
    steps.push(['Sam', 'INSERT … ON CONFLICT DO NOTHING adds no row']);
    steps.push(['Sam', 'is told "taken"']);
  } else if (apart) ['Noor', 'Sam'].forEach(whole);
  else ['Noor', 'Sam'].map((who) => [who, look(who)]).forEach(([who, free]) => free && insert(who));
  return { steps, stored };
}

const check = (name, text) =>
  `<label class="dk-flex dk-items-center dk-gap-8 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-flag="${name}"> <span class="dk-flex-1 dk-min-w-0">${text}</span></label>`;

export function initDemo(root) {
  const state = { apart: false, forUpdate: false };
  let constraint = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">Noor and Sam both press Book for seat <strong>A12</strong>.</p>
        ${check('apart', 'Sam presses after Noor has finished')}
        <div data-lock>${check('forUpdate', 'Add FOR UPDATE to the check')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!flag) return;
        state[flag] = event.target.checked;
        draw(vp);
      });
    }
    vp.querySelector('[data-lock]').hidden = constraint;
    const { steps, stored } = play({ constraint, ...state });
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0" role="status">${stored.length > 1 ? status('Seat A12 is booked twice.', 'bad') : status('Seat A12 is booked once.', 'ok')}</p>
      <ol class="dk-m-t6 dk-p-0 dk-list-none">${steps
        .map(([who, what]) => `<li class="dk-p-6-0 dk-border-t dk-break-word"><strong>${who}</strong> ${what}</li>`)
        .join('')}</ol>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { constraint = false; draw(vp); },
    renderFixed: (vp) => { constraint = true; draw(vp); },
  });
}
