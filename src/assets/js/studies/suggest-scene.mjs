import { run, apply, can } from './suggest-sim.mjs';

const WRONG = { chatty: 'a request for every letter', blink: 'the list went empty', old: 'an old answer replaced a newer one', moved: 'the wrong recipe opened', early: 'it searched before they had chosen' };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  const note = () => {
    if (state.searched) return `Results for “${state.searched}”`;
    if (state.opened) return `Opened: ${state.opened}`;
    return state.rows.length ? '' : 'Nothing to show';
  };

  function paint(from = state.log.length - 1) {
    $('[data-query]').textContent = state.q;
    $('[data-rows]').replaceChildren(...state.rows.map((row) => el('li', '', row)));
    $('[data-note]').textContent = note();
    const row = el('li', 'wire__row');
    row.append(el('strong', '', 'On the way'), el('span', '', state.queue.join(', ') || 'nothing'));
    $('[data-wire]').replaceChildren(row);
    $('[data-sent]').textContent = String(state.sent);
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
      input.disabled = state.queue.length > 0;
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
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
