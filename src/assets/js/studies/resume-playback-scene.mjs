import { run, apply, wrong, FILM } from './resume-sim.mjs';

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const at = state.open ? state.phone : state.held.pos;
    $('[data-bar]').style.width = `${Math.min(100, (at / FILM) * 100)}%`;
    $('[data-place]').textContent = at ? `${state.open ? 'At' : 'Resume at'} minute ${at}` : 'Not started';
    $('[data-open]').textContent = state.open ? 'Playing on the phone' : 'The app is closed';
    $('[data-signal-text]').textContent = state.online ? 'Online' : 'No signal';
    $('[data-held]').textContent = `Minute ${state.held.pos}${state.held.from ? `, from the ${state.held.from}` : ''}`;
    $('[data-truth]').textContent = `Minute ${state.truth}`;
    $('[data-unsent]').textContent = state.unsent ? `Minute ${state.unsent.pos}` : 'Nothing';
    $('.resume__holds').classList.toggle('is-dead', wrong(state));
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => {
      const li = document.createElement('li');
      li.className = `lane lane--${e.kind}`;
      li.textContent = e.text;
      return li;
    }));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
  }

  const act = (a) => { state = apply(state, a); paint(); };
  scene.addEventListener('change', (e) => {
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
