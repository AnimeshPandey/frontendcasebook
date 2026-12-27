import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export const PEOPLE = [3, 30, 300];

// Everyone asks while the entry is expired and the first build is still running.
export function expire({ people, share, fails = false }) {
  const builds = share ? Math.min(people, 1) : people;
  return { builds, served: fails ? 0 : people, failed: fails ? people : 0 };
}

export function initDemo(root) {
  const state = { people: PEOPLE[1], fails: false };
  let share = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">The price list has just expired. A build takes a few seconds.</p>
        <label class="dk-flex dk-items-center dk-gap-8 dk-mt-8 dk-fs-13">People asking before it finishes
          <select data-people class="dk-flex-none">${PEOPLE.map((n) => `<option value="${n}"${n === state.people ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="dk-flex dk-items-center dk-gap-8 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-fails> <span class="dk-flex-1 dk-min-w-0">The load fails</span></label>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.matches('[data-people]')) state.people = Number(event.target.value);
        else if (event.target.matches('[data-fails]')) state.fails = event.target.checked;
        else return;
        draw(vp);
      });
    }
    const result = expire({ ...state, share });
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0" role="status">${result.builds > 1 ? status(`${result.builds} builds of the same list started.`, 'bad') : status('One build started.', 'ok')}</p>
      <p class="dk-m-t6">${result.failed ? `All ${result.failed} get ${share ? 'the same error. The next request starts a new build' : 'an error'}.` : `All ${result.served} get the list.`}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { share = false; draw(vp); },
    renderFixed: (vp) => { share = true; draw(vp); },
  });
}
