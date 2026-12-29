import { run, apply, over, stopped, STORIES, LENGTH } from './stories-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const HALT = { held: 'Clock stopped: a finger is down', paused: 'Clock stopped: paused', hidden: 'Clock stopped: tab hidden', loading: 'Clock waiting for the picture' };

function view(s) {
  if (over(s)) return [el('p', 'msg__empty', 'No more stories')];
  const story = STORIES[s.i];
  let art = el('p', 'stories__loading', 'Picture loading…');
  if (!s.loading) {
    art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    art.setAttribute('class', 'stories__pic');
    art.setAttribute('viewBox', '0 0 64 40');
    art.setAttribute('role', 'img');
    art.setAttribute('aria-label', `Picture of a ${story.art}`);
    art.innerHTML = `<use href="#story-${story.art}"></use>`;
  }
  return [art, el('strong', '', story.title), el('span', '', story.text)];
}

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint(from = state.log.length - 1) {
    $('[data-bars]').replaceChildren(...STORIES.map((_, n) => {
      const li = el('li', '');
      const fill = el('span', '');
      fill.style.width = `${n < state.i ? 100 : n === state.i ? (state.at / LENGTH) * 100 : 0}%`;
      li.append(fill);
      return li;
    }));
    $('[data-who]').textContent = over(state) ? 'Stories' : STORIES[state.i].who;
    $('[data-nth]').textContent = over(state) ? 'Finished' : `${state.i + 1} of ${STORIES.length}`;
    $('[data-view]').replaceChildren(...view(state));
    $('[data-clock]').textContent = over(state) ? 'Clock stopped: the end' : HALT[stopped(state)] ?? 'Clock running';
    $('[data-seen]').textContent = over(state) ? 'All over' : `${Math.min(state.seen, LENGTH)} of ${LENGTH} seconds`;
    $('[data-lost]').textContent = state.lost.map((l) => l.title).join(', ') || 'Nothing';
    $('[data-lost]').closest('.holds').classList.toggle('is-dead', state.lost.length > 0);
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    $('[data-act="hold"]').setAttribute('aria-pressed', state.held);
    $('[data-act="hands"]').setAttribute('aria-pressed', state.busy);
    $('[data-act="hold"]').disabled = state.busy || over(state);
    $('[data-act="pause"]').disabled = !state.button || over(state);
    $('[data-act="pause"]').textContent = state.paused ? 'Play' : 'Pause';
    for (const a of ['wait', 'away', 'weak']) $(`[data-act="${a}"]`).disabled = over(state);
  }

  const act = (action) => {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const before = state.log.length;
    state = apply(state, action);
    paint(before);
    if (focused?.disabled) $('[data-act="restart"]').focus();
  };

  scene.addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a) act(a);
  });
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
