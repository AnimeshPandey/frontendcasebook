import { run, apply, unread, missed } from './unread-sim.mjs';

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    for (const name of ['phone', 'laptop']) {
      const n = unread(state, name);
      $(`[data-unread="${name}"]`).textContent = n ? `${n} unread` : 'No unread';
      const newest = state.last;
      $(`[data-msgs="${name}"]`).replaceChildren(...[4, 3, 2, 1, 0].map((back) => {
        const li = document.createElement('li');
        const id = newest - back;
        li.className = 'chat__msg';
        li.textContent = id > state[name].mark ? `New: message ${id}` : `Message ${id}`;
        return li;
      }));
    }
    $('[data-server]').textContent = state.share ? `Message ${state.server}` : 'Not kept';
    $('[data-saw]').textContent = `Message ${state.saw}`;
    const lost = missed(state);
    $('[data-missed]').textContent = lost ? `${lost} messages` : 'None';
    $('[data-missed]').closest('.holds').classList.toggle('is-dead', lost > 0);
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
