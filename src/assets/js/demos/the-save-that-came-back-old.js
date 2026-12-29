import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const OLD = '4 Old Street';
const NEW = '9 New Road';

export function play({ check, behind = true }) {
  const primary = { address: OLD, position: 1 };
  let replica = { ...primary };
  const save = (address) => {
    primary.address = address;
    primary.position += 1;
    if (!behind) replica = { ...primary };
    return primary.position;
  };

  const seen = save(NEW);
  const fromReplica = !check || replica.position >= seen;
  const shown = (fromReplica ? replica : primary).address;
  save(shown); // the form sends every field it holds, with the new phone number
  const log = [
    `Noor saves ${NEW}. The primary stores it.`,
    `The page reloads from the ${fromReplica ? 'replica' : 'primary'}. It shows ${shown}.`,
    `Noor changes the phone number and saves. The form also sends ${shown}.`,
  ];
  return { log, shown, stored: primary.address };
}

export function initDemo(root) {
  let behind = true;
  let check = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="behind" checked> <span>The replica is a few seconds behind</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'behind') return;
        behind = event.target.checked;
        draw(vp);
      });
    }
    const { log, stored } = play({ check, behind });
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${log.map((line) => `<li>${line}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10">Address in the database. <strong>${stored}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${stored === NEW ? status('The new address is kept.', 'ok') : status('The new address is gone.', 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { check = false; draw(vp); },
    renderFixed: (vp) => { check = true; draw(vp); },
  });
}
