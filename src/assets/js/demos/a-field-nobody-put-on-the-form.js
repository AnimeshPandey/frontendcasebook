import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export const STORED = { name: 'Ivo', timezone: 'UTC', role: 'member', plan: 'free' };
export const SENT = { name: 'Ivo K', role: 'admin', plan: 'enterprise' };

export function play({ allow, block = false }) {
  let body = { ...SENT };
  if (allow) body = Object.fromEntries(Object.entries(body).filter(([key]) => key === 'name' || key === 'timezone'));
  else if (block) delete body.role;
  const saved = { ...STORED, ...body };
  const gained = ['role', 'plan'].filter((key) => saved[key] !== STORED[key]);
  return { saved, gained };
}

export function initDemo(root) {
  let block = false;
  let allow = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15 dk-break-word">The request sends <code>${JSON.stringify(SENT)}</code></p>
        <div data-block><label class="dk-check dk-m-t6"><input type="checkbox" data-flag="block"> <span>Delete role before merging</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'block') return;
        block = event.target.checked;
        draw(vp);
      });
    }
    vp.querySelector('[data-block]').hidden = allow;
    const { saved, gained } = play({ allow, block });
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0" role="status">${gained.length ? status(`The caller changed their own ${gained.join(' and ')}.`, 'bad') : status('Only the name changed.', 'ok')}</p>
      <ul class="dk-m-t6 dk-p-0 dk-list-none">${Object.entries(saved)
        .map(([key, value]) => `<li class="dk-p-6-0 dk-border-t dk-break-word"><strong>${key}</strong> ${value}</li>`)
        .join('')}</ul>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { allow = false; draw(vp); },
    renderFixed: (vp) => { allow = true; draw(vp); },
  });
}
