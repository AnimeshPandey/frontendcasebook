import { run, apply, inMatch } from './lobby-sim.mjs';

const SCREEN = { idle: 'Ready', queue: 'Searching', found: 'Match found', playing: 'In a match', menu: 'Back at the menu' };

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const found = state.phase === 'found';
    $('[data-screen]').textContent = found ? `${SCREEN.found}: ${state.screen} s` : SCREEN[state.phase];
    $('[data-players]').replaceChildren(...Object.entries(state.who).map(([name, status]) => {
      const li = document.createElement('li');
      li.textContent = `${name}: ${status}`;
      return li;
    }));
    $('[data-find]').hidden = found || state.phase === 'playing';
    for (const b of scene.querySelectorAll('[data-wrong]')) b.disabled = found || state.phase === 'playing';
    $('[data-answer]').hidden = !found;
    $('[data-in]').textContent = `${inMatch(state)} of 4`;
    $('[data-mine]').textContent = state.screen ?? 'None';
    $('[data-server]').textContent = state.server < 0 && state.server !== null ? 'Closed' : state.server ?? 'None';
    $('[data-in]').closest('.holds').classList.toggle('is-dead', state.screen !== state.server);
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
    for (const box of scene.querySelectorAll('[data-toggle]')) {
      box.checked = state[box.dataset.toggle];
      box.disabled = found;
    }
    // The pressed control may just have gone.
    if (focused?.closest('[hidden]') || focused?.disabled) $(found ? '[data-answer]' : state.phase === 'playing' ? '[data-act="restart"]' : '[data-find]').focus();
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
