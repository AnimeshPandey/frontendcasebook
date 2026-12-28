import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

/** A reply asks for one or two lookups. The next request is accepted only if every call has a result. */
export function play({ all, cities = 2 }) {
  const calls = ['Pune', 'Goa'].slice(0, cities).map((city, i) => ({ id: `call_${i + 1}`, city }));
  const answered = all ? calls : calls.slice(0, 1);
  const missing = calls.filter((call) => !answered.includes(call)).map((call) => call.id);
  return { calls, answered: answered.length, missing, accepted: missing.length === 0 };
}

export function initDemo(root) {
  let two = true;
  let all = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="two" checked> <span>The question names two cities</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'two') return;
        two = event.target.checked;
        draw(vp);
      });
    }
    const r = play({ all, cities: two ? 2 : 1 });
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">The model asks for: <strong>${r.calls.map((c) => `weather in ${c.city} (${c.id})`).join(', ')}</strong></p>
      <p class="dk-m-0">Results sent back: <strong>${r.answered} of ${r.calls.length}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${r.accepted ? status('The next request is accepted.', 'ok') : status(`Rejected: ${r.missing.join(', ')} has no result.`, 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { all = false; draw(vp); },
    renderFixed: (vp) => { all = true; draw(vp); },
  });
}
