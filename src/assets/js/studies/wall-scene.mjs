import { run, apply, can, place } from './wall-sim.mjs';

const WRONG = { jump: 'pins moved under their thumb', order: 'tabbing jumped back up', zigzag: 'read right to left', shuffle: 'seen pins moved', lost: 'their place was lost' };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const row = (label, value) => {
  const li = el('li', 'wire__row');
  li.append(el('strong', '', label), el('span', '', value));
  return li;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function pins() {
    const spots = place(state);
    const list = $('[data-pins]');
    const board = $('[data-board]');
    const turned = state.done.includes('turn');
    list.replaceChildren(
      ...spots.map((spot, i) => {
        const li = el('li', state.loaded ? 'pin' : 'pin pin--waiting', String(i + 1));
        if (turned ? i === 4 : state.moved.includes(i)) li.classList.add('pin--read');
        li.style.left = `${(spot.column * 100) / state.columns}%`;
        li.style.width = `calc(${100 / state.columns}% - 6px)`;
        li.style.top = `${spot.top}px`;
        li.style.height = `${spot.height}px`;
        return li;
      }),
    );
    // Room below, so the screen can sit at any scroll number.
    const end = Math.max(0, ...spots.map((s) => s.top + s.height));
    list.style.height = `${Math.max(end, turned ? state.scroll + board.clientHeight : 0)}px`;
    board.scrollTop = state.scroll;
  }

  function paint(from = state.log.length - 1) {
    pins();
    $('[data-wire]').replaceChildren(
      row('Columns', String(state.columns)),
      row('Sizes sent', state.sizes ? 'with the pins' : 'with the pictures'),
    );
    $('[data-wrong]').textContent = state.wrong.map((w) => WRONG[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    const heard = $('[data-say]');
    // A repeated sentence is only read again if the text changes.
    heard.textContent = news && heard.textContent === news ? `${news}\u00a0` : news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) {
      input.checked = state[input.dataset.toggle];
      input.disabled = state.count > 0;
    }
    for (const [a, able] of Object.entries(can(state))) scene.querySelector(`[data-act="${a}"]`).disabled = !able;
  }

  const act = (action) => {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const before = state.log.length;
    state = apply(state, action);
    paint(before);
    if (action === 'restart') $('[data-say]').textContent = 'Started again';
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
  scene.addEventListener('scene:moved', pins);
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
