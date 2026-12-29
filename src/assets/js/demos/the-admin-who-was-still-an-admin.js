import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

// Minutes after 09:58, when the token was signed. The role is removed at minute 2.
const SIGNED_ADMIN = true;
const TRIES = [
  { at: 3, time: '10:01' },
  { at: 22, time: '10:20' },
  { at: 47, time: '10:45' },
];

export function play({ lookUp, minutes = 60 }) {
  const results = TRIES.map(({ at, time }) => {
    if (at >= minutes) return { time, deleted: false, why: 'the token has expired, and a new one says viewer' };
    if (lookUp) return { time, deleted: false, why: 'the database says viewer' };
    return { time, deleted: SIGNED_ADMIN, why: 'the token says admin' };
  });
  return { results, deleted: results.filter((r) => r.deleted).length };
}

export function initDemo(root) {
  let minutes = 60;
  let lookUp = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="short"> <span>Tokens last 5 minutes, not 60</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'short') return;
        minutes = event.target.checked ? 5 : 60;
        draw(vp);
      });
    }
    const { results, deleted } = play({ lookUp, minutes });
    const outcome = deleted === 0 ? 'Nothing was deleted.' : `${deleted} ${deleted === 1 ? 'project was' : 'projects were'} deleted after the role was removed.`;
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-m-0">${results.map((r) => `<li>${r.time}. ${r.deleted ? 'Deleted' : 'Refused'}, as ${r.why}.</li>`).join('')}</ul>
      <p class="dk-m-0 dk-mt-10" role="status">${status(outcome, deleted === 0 ? 'ok' : 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { lookUp = false; draw(vp); },
    renderFixed: (vp) => { lookUp = true; draw(vp); },
  });
}
