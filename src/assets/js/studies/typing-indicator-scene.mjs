import { run, apply, line, online } from './typing-sim.mjs';

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const group = state.crowdAt !== null;
    $('[data-title]').textContent = group ? 'Five-a-side' : 'Sam';
    $('[data-presence]').textContent = group ? 'Group, 31 people' : online(state) ? 'online' : 'last seen a while ago';
    $('[data-msgs]').replaceChildren(...Array.from({ length: Math.min(state.messages, 2) }, () => {
      const li = document.createElement('li');
      li.className = 'chat__msg';
      li.textContent = 'Yes! Leaving now.';
      return li;
    }));
    $('[data-line]').textContent = line(state);
    $('[data-sam]').textContent = state.alive ? (state.draft ? 'On, with a draft' : 'On') : 'Off';
    $('[data-signals]').textContent = state.signals;
    $('[data-time]').textContent = `${state.t} seconds`;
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
