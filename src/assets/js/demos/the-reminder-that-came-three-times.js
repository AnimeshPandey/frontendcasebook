import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const CUSTOMERS = ['Rua', 'Tomas'];

export function play({ claim, scaled = true }) {
  const copies = scaled ? 3 : 1;
  const taken = new Set();
  const sent = Object.fromEntries(CUSTOMERS.map((name) => [name, 0]));
  const log = [];
  for (let copy = 1; copy <= copies; copy++) {
    for (const name of CUSTOMERS) {
      const key = `${name}:today`;
      if (claim && taken.has(key)) {
        log.push(`Copy ${copy}: ${name} is already claimed.`);
        continue;
      }
      taken.add(key);
      sent[name] += 1;
      log.push(`Copy ${copy} emails ${name}.`);
    }
  }
  return { log, sent, copies };
}

export function initDemo(root) {
  let scaled = true;
  let claim = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="scaled" checked> <span>Run three copies of the service</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'scaled') return;
        scaled = event.target.checked;
        draw(vp);
      });
    }
    const { log, sent } = play({ claim, scaled });
    const most = Math.max(...Object.values(sent));
    const totals = Object.entries(sent).map(([name, n]) => `${name}: ${n}`).join(', ');
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${log.map((line) => `<li>${line}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10">Emails received. <strong>${totals}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${most === 1 ? status('One reminder each.', 'ok') : status(`Each customer got ${most} reminders.`, 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { claim = false; draw(vp); },
    renderFixed: (vp) => { claim = true; draw(vp); },
  });
}
