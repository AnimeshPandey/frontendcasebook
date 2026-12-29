import { run, apply, atTop, NOTICES } from './pull-sim.mjs';

const WRONG = { mid: 'a scroll counted as a pull', page: 'the whole page reloaded', moved: 'their line moved away', stuck: 'the spinner never stops', nopull: 'no way to refresh without dragging' };
const STATE = { way: 'on the way', arrived: 'arrived', failed: 'failed', lost: 'lost in the reload' };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function place() {
    if (atTop(state)) return 'At the top';
    return state.items[state.top] === NOTICES[3] ? 'On the Ferry 4 line' : 'On a line they were not reading';
  }

  function paint(from = state.log.length - 1) {
    $('[data-list]').replaceChildren(...state.items.slice(state.top, state.top + 3).map((n) => el('li', n === NOTICES[3] ? 'is-reading' : '', n)));
    $('[data-spin]').textContent = state.spinner ? 'Checking for news…' : '';
    $('[data-note]').textContent = state.note;
    $('[data-draft]').textContent = state.draft || 'Empty';
    $('[data-refresh]').hidden = !state.button;
    const row = el('li', `wire__row${state.last === 'failed' || state.last === 'lost' ? ' wire__row--bad' : ''}`);
    row.append(el('strong', '', state.asked ? `Request ${state.asked}` : 'Nothing sent yet'), el('span', '', STATE[state.last] || ''));
    $('[data-wire]').replaceChildren(row);
    $('[data-place]').textContent = place();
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
      input.disabled = state.busy;
    }
    const off = { read: !atTop(state), back: atTop(state), pull: !atTop(state), arrive: !state.busy, drop: !state.busy };
    for (const [a, disabled] of Object.entries(off)) scene.querySelector(`[data-act="${a}"]`).disabled = disabled;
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
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
