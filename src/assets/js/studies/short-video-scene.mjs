import { run, apply, name, has, unwatched, waiting, LENGTH } from './clip-sim.mjs';

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);
  const share = (seconds) => `${(seconds / LENGTH) * 100}%`;

  function paint() {
    const stuck = waiting(state);
    $('[data-clock]').textContent = `${state.t} s`;
    $('[data-screen]').classList.toggle('is-waiting', stuck);
    $('[data-title]').textContent = name(state.at);
    const now = stuck ? 'Loading' : state.pos >= LENGTH ? 'Finished' : `${state.pos} of ${LENGTH} s`;
    $('[data-state]').textContent = now;
    $('[data-have]').style.width = share(has(state, state.at));
    $('[data-seen]').style.width = share(state.pos);
    $('[data-waited]').textContent = state.waited;
    $('[data-waste]').textContent = unwatched(state).toFixed(1);
    // Announced when the clip or its state flips, not every second.
    const news = `${name(state.at)}: ${stuck ? 'loading' : 'playing'}`;
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    $('[data-queue]').replaceChildren(...[1, 2, 3].map((ahead) => {
      const i = state.at + ahead;
      const li = document.createElement('li');
      const got = Math.floor(has(state, i));
      li.innerHTML = '<span></span><span class="queue__bar" aria-hidden="true"><i></i></span><span></span>';
      li.firstChild.textContent = name(i);
      li.querySelector('i').style.width = share(has(state, i));
      li.lastChild.textContent = got ? `${got} s` : 'nothing';
      return li;
    }));
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => {
      const li = document.createElement('li');
      li.className = `lane lane--${e.kind}`;
      li.textContent = e.text;
      return li;
    }));
    lane.scrollTop = lane.scrollHeight;
    for (const r of scene.querySelectorAll('[name="study-link"]')) r.checked = r.value === state.net;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
  }

  const act = (a) => { state = apply(state, a); paint(); };
  scene.addEventListener('change', (e) => {
    if (e.target.name === 'study-link') {
      act(`fault:${e.target.value}`);
      act('again');
    }
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (a) act(a.dataset.act);
  });
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
