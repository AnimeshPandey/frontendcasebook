import { run, apply, read, cursor } from './coedit-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const NAMES = { cursor: 'a cursor jumped', mixed: 'letters shuffled', undo: 'Jonas’s words undone', overwrite: 'Jonas’s words overwritten' };
const MOST = 80;

function line(s) {
  const letters = s.page.filter((c) => !c.gone);
  const at = cursor(s);
  const caret = el('span', 'coedit__caret');
  caret.append(el('span', 'visually-hidden', ' (Meera’s cursor) '));
  const parts = [];
  for (let i = 0; i <= letters.length; i++) {
    if (i === at) parts.push(caret);
    if (i === letters.length) break;
    const { ch, by } = letters[i];
    const kind = by === 'Jonas' ? 'coedit__theirs' : '';
    const last = parts.at(-1);
    if (last && last !== caret && last.className === kind) last.textContent += ch;
    else parts.push(el('span', kind, ch));
  }
  return parts;
}

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint(from = state.log.length - 1) {
    $('[data-status]').textContent = state.offline ? 'In a tunnel' : 'Online';
    $('[data-page]').replaceChildren(...line(state));
    $('[data-held]').textContent = state.anchor ? 'Cursor: kept on a letter' : 'Cursor: kept as a number';
    $('[data-jonas]').textContent = read(state.offline ? state.theirs : state.page);
    $('[data-wrong]').textContent = [...new Set(state.wrong)].map((w) => NAMES[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    $('[data-act="tunnel"]').setAttribute('aria-pressed', state.offline);
    const full = read(state.page).length >= MOST;
    for (const a of ['type', 'jonas']) $(`[data-act="${a}"]`).disabled = full;
    $('[data-act="both"]').disabled = full || state.offline;
    $('[data-act="undo"]').disabled = state.offline;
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
