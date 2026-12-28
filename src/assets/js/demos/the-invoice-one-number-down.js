import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

// Sam's account asks for an invoice that belongs to the other account.
export function play({ scoped, random = false, forwarded = false }) {
  const theirs = random ? '9c2f4b7e' : '1041';
  const asked = random && !forwarded ? '1041' : theirs;
  const exists = asked === theirs;
  const leaked = exists && !scoped;
  const how = !random ? 'types the number below their own' : forwarded ? 'opens a link from a forwarded email' : 'guesses a number';
  return {
    asked,
    leaked,
    steps: [
      ['Sam', `${how}: GET /invoices/${asked}`],
      ['Server', 'sees a valid session for Sam'],
      ['Database', scoped ? `looks for invoice ${asked} owned by Sam's account` : `looks for invoice ${asked}`],
      ['Server', leaked ? "answers 200 with the other account's invoice" : 'answers 404'],
    ],
  };
}

const check = (name, text) =>
  `<label class="dk-check dk-m-t6"><input type="checkbox" data-flag="${name}"> <span>${text}</span></label>`;

export function initDemo(root) {
  const state = { random: false, forwarded: false };
  let scoped = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        ${check('random', 'Use long random ids')}
        <div data-forwarded>${check('forwarded', 'The id was in a forwarded email')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!flag) return;
        state[flag] = event.target.checked;
        draw(vp);
      });
    }
    vp.querySelector('[data-forwarded]').hidden = !state.random;
    const { steps, leaked } = play({ scoped, ...state });
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0" role="status">${leaked ? status("Another account's invoice was shown.", 'bad') : status('Nothing was shown.', 'ok')}</p>
      <ol class="dk-m-t6 dk-p-0 dk-list-none">${steps
        .map(([who, what]) => `<li class="dk-p-6-0 dk-border-t dk-break-word"><strong>${who}</strong> ${what}</li>`)
        .join('')}</ol>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { scoped = false; draw(vp); },
    renderFixed: (vp) => { scoped = true; draw(vp); },
  });
}
