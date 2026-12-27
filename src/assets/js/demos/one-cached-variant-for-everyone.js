import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const VISITORS = { Ben: 'B', Asha: 'A', Cara: 'A', Dev: 'B' };

// The same four visitors through one shared cache. `keyed` is the fix.
export function runVisits(order, keyed) {
  const cache = new Map();
  let logged = 0;
  const visits = order.map((name) => {
    const assigned = VISITORS[name];
    const key = keyed ? `GET /pricing variant=${assigned}` : 'GET /pricing';
    const hit = cache.has(key);
    if (!hit) cache.set(key, assigned);
    if (keyed || !hit) logged += 1; // broken: only the server that builds the page logs
    return { name, assigned, saw: cache.get(key), hit };
  });
  return { visits, logged, wrong: visits.filter((v) => v.saw !== v.assigned).length };
}

export const ORDERS = {
  ben: { label: 'Ben arrives first', names: ['Ben', 'Asha', 'Cara', 'Dev'] },
  asha: { label: 'Asha arrives first', names: ['Asha', 'Ben', 'Cara', 'Dev'] },
};

export function initDemo(root) {
  let order = 'ben';
  let keyed = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">A pricing page has two variants. Ben and Dev are in B. Asha and Cara are in A. One shared cache sits in front of the page.</p>
        <div role="group" aria-label="Who arrives first" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(ORDERS)
          .map(([key, o]) => btn(o.label, `data-key="${key}"`))
          .join('')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-key]');
        if (!button) return;
        order = button.dataset.key;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-key]')) {
      const on = button.dataset.key === order;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const run = runVisits(ORDERS[order].names, keyed);
    const headline = run.wrong
      ? status(`${run.wrong} of 4 visitors saw the other group's page.`, 'bad')
      : status('Every visitor saw their own page.', 'ok');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0" role="status">${headline}</p>
      <ul class="dk-m-t6">${run.visits
        .map((v) => `<li class="dk-break-word">${v.name}: in ${v.assigned}, saw ${v.saw} (${v.hit ? 'from cache' : 'built now'})</li>`)
        .join('')}</ul>
      <p class="dk-m-t6">Views logged: ${run.logged} of 4.</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { keyed = false; draw(vp); },
    renderFixed: (vp) => { keyed = true; draw(vp); },
  });
}
