import { run, apply, can, view, status } from './stream-sim.mjs';

const WRONG = { split: 'a broken character', raw: 'code shown as backticks', yank: 'the view jumped', runaway: 'Stop did not stop it', cut: 'half an answer looked whole' };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function openLabel() {
    const now = status(state);
    if (now === 'Writing') return 'still writing';
    if (now === 'Stopped') return 'stopped here';
    return state.cut && state.dropped ? 'cut off' : '';
  }

  function paint(from = state.log.length - 1) {
    const answer = $('[data-answer]');
    answer.replaceChildren(...view(state).map((b) => {
      if (!b.code) return el('p', '', b.text);
      const label = b.open ? openLabel() : '';
      const code = el('pre', `quill__code${label ? ' quill__code--open' : ''}`);
      code.append(el('code', '', b.text));
      if (label) code.append(el('span', 'quill__writing', label));
      return code;
    }));
    answer.scrollTop = state.up ? 0 : answer.scrollHeight;
    $('[data-status]').textContent = status(state);
    $('[data-place]').textContent = state.up ? 'They are reading the first line' : '';
    const row = el('li', 'wire__row');
    const stream = state.dropped ? 'broken' : state.stopped && state.stop ? 'cancelled' : state.got === 3 ? 'ended' : state.got ? 'open' : 'not started';
    row.append(el('strong', '', 'Stream'), el('span', '', `${stream}, ${state.got} of 3 parts`));
    $('[data-wire]').replaceChildren(row);
    $('[data-parts]').textContent = `${state.got} of 3`;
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
      input.disabled = state.got > 0;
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
