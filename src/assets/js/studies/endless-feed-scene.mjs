import { run, apply, rows, reading, shownPost, twice } from './scroll-sim.mjs';

const WORDS = ['A harbour at six', 'Soup, third try', 'The cat on the router', 'New bike day', 'Rain on the line'];

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const post = state.screen === 'post';
    $('[data-where]').textContent = post ? `Post ${shownPost(state)}` : state.at ? 'Far down' : 'At the top';
    $('[data-posts]').replaceChildren(...(post ? [state.opened] : state.posts.slice(state.at, state.at + 3)).map((id) => {
      const li = document.createElement('li');
      li.textContent = `Post ${id}: ${WORDS[id % WORDS.length]}`;
      return li;
    }));
    $('[data-pill-row]').hidden = post || !state.waiting.length;
    $('[data-pill]').textContent = `Show ${state.waiting.length} new posts`;
    $('[data-open]').hidden = post;
    $('[data-back]').hidden = !post;
    $('[data-rows]').textContent = rows(state);
    $('[data-top]').textContent = reading(state);
    $('[data-twice]').textContent = twice(state);
    $('[data-rows]').closest('.holds').classList.toggle('is-dead', twice(state) > 0);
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
    // The pressed button may just have been hidden.
    if (focused?.closest('[hidden]')) $(post ? '[data-back]' : '[data-open]').focus();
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
