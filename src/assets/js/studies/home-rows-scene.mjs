import { run, apply, summary } from './rows-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function shelf(row, opened) {
    const box = el('div', `shelf${row.held ? ' shelf--held' : ''}`);
    const list = el('ul', '');
    list.setAttribute('role', 'list');
    list.append(...(row.held ? ['', '', ''] : row.cards).map((t) => el('li', t && t === opened ? 'is-open' : '', t)));
    box.append(el('p', 'shelf__name', row.held ? 'Still coming' : row.name), list);
    return box;
  }

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const { phase, opened, aimed, ms } = state;
    const busy = phase === 'loading' || phase === 'partial';
    const s = summary(state);
    const rows = state.rows.filter((r) => !r.held || state.hold);
    // The last row holds the card that was opened, unless a late row took its spot.
    const hit = opened && opened !== aimed ? 1 : rows.length - 1;
    $('[data-screen]').textContent = opened ? `Opened: ${opened}` : { closed: 'Closed', loading: 'Loading', partial: 'Loading', ready: 'Ready' }[phase];
    $('[data-rows]').replaceChildren(...rows.map((row, i) => shelf(row, i === hit ? opened : null)));
    $('[data-open]').hidden = busy;
    $('[data-wait]').hidden = !busy;
    $('[data-tap]').hidden = phase !== 'ready' && phase !== 'partial';
    for (const b of scene.querySelectorAll('[data-wrong]')) b.disabled = busy;
    $('[data-cards]').textContent = s.cards;
    $('[data-different]').textContent = s.different;
    $('[data-ms]').textContent = ms === null ? (phase === 'loading' ? 'Still waiting' : 'Not yet') : `${ms} ms`;
    $('[data-cards]').closest('.holds').classList.toggle('is-dead', s.different < s.cards || s.empty > 0 || phase === 'loading' || opened !== aimed);
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) {
      box.checked = state[box.dataset.toggle];
      box.disabled = busy;
    }
    // The pressed control may just have gone.
    if (focused?.closest('[hidden]') || focused?.disabled) $(busy ? '[data-wait]' : '[data-open]').focus();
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
