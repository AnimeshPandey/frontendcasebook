import { run, apply, format, position } from './card-sim.mjs';

const WRONG = { moved: 'the cursor jumped', cut: 'digits were cut off', short: 'a real card was refused', typing: 'they typed it by hand', logged: 'the number is in the shop’s log' };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const requests = (s) => {
  if (!s.route) return [['Nothing sent yet', '']];
  return s.route === 'token'
    ? [['Phone to provider', 'the card number'], ['Phone to shop', 'a token']]
    : [['Phone to shop', 'the whole card number'], ['Shop to provider', 'the card number']];
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function field() {
    const text = format(state);
    const box = $('[data-field]');
    if (!text) return box.replaceChildren(el('span', 'card__empty', 'Card number'));
    const at = position(state, state.at);
    const caret = el('i', 'card__caret');
    caret.setAttribute('aria-hidden', 'true');
    box.replaceChildren(document.createTextNode(text.slice(0, at)), caret, document.createTextNode(text.slice(at)));
  }

  function paint(from = state.log.length - 1) {
    field();
    $('[data-note]').textContent = state.note;
    $('[data-server]').textContent = state.server === 'token' ? 'A token' : state.server ? 'The whole card number' : 'Nothing';
    $('[data-wrong]').textContent = state.wrong.map((w) => WRONG[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    $('[data-wire]').replaceChildren(...requests(state).map(([name, what]) => {
      const li = el('li', 'wire__row');
      li.append(el('strong', '', name), el('span', '', what));
      return li;
    }));
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    const heard = $('[data-say]');
    // A repeated sentence is only read again if the text changes.
    heard.textContent = news && heard.textContent === news ? `${news}\u00a0` : news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    $('[data-act="fix"]').disabled = state.paid || state.digits[8] !== '9';
    $('[data-act="pay"]').disabled = state.paid || !state.digits;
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
