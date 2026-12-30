import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const FIRST = '12 Elm Road';
const SECOND = 'Flat 3, 12 Elm Road';
const clock = (seconds) => `10:00:0${seconds}`;

export function play({ check, ahead = true, stale = false }) {
  const row = { address: '4 Old Street', stamp: -1, version: 1 };
  const save = ({ address, stamp, version }) => {
    if (check) {
      if (version !== row.version) return 'Not saved, this page is out of date';
      Object.assign(row, { address, version: row.version + 1 });
      return 'Saved';
    }
    // The reply is the same whether or not the row changes.
    if (stamp > row.stamp) Object.assign(row, { address, stamp });
    return 'Saved';
  };

  // Server A takes the save at 0 seconds. Server B takes the one at 2 seconds.
  const stampA = ahead ? 3 : 0;
  const first = save({ address: FIRST, stamp: stampA, version: 1 });
  const second = save({ address: SECOND, stamp: 2, version: stale ? 1 : 2 });
  const note = (stamp, version) => (check ? `The page sends version ${version}.` : `It stamps the write ${clock(stamp)}.`);
  const log = [
    `${clock(0)}. Noor saves ${FIRST}. Server A takes it. ${note(stampA, 1)} Reply: ${first}.`,
    `${clock(2)}. Noor saves ${SECOND}. Server B takes it. ${note(2, stale ? 1 : 2)} Reply: ${second}.`,
  ];
  return { log, replies: [first, second], stored: row.address };
}

export function initDemo(root) {
  const flags = { ahead: true, stale: false };
  let check = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="ahead" checked> <span>Server A's clock is 3 seconds ahead</span></label></div>
        <div><label class="dk-check"><input type="checkbox" data-flag="stale"> <span>The second page never saw the first save</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!(flag in flags)) return;
        flags[flag] = event.target.checked;
        draw(vp);
      });
    }
    const { log, replies, stored } = play({ check, ...flags });
    const refused = replies[1] !== 'Saved';
    const verdict = stored === SECOND ? status('The flat number is kept.', 'ok')
      : refused ? status('The second save was refused, and Noor is told.', 'ok')
        : status('The flat number is gone, and nobody is told.', 'bad');
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${log.map((line) => `<li>${line}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10">Address in the database. <strong>${stored}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${verdict}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { check = false; draw(vp); },
    renderFixed: (vp) => { check = true; draw(vp); },
  });
}
