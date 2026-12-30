import { run, apply, can, total } from './cart-sim.mjs';

const WRONG = { lost: 'an item was lost', summed: 'quantities added up', surprise: 'a silent new price', vanished: 'a line vanished', seen: 'someone else saw it' };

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

  function paint(from = state.log.length - 1) {
    $('[data-who]').textContent = state.who;
    $('[data-lines]').replaceChildren(
      ...state.lines.map((l) => {
        const li = el('li', 'crumb__line');
        li.append(el('span', '', `${l.qty} × ${l.name}`), el('span', '', `£${l.price}`));
        if (l.note) li.append(el('em', '', l.note));
        return li;
      }),
    );
    $('[data-total]').textContent = state.lines.length ? `Total £${total(state)}` : 'The cart is empty';
    $('[data-wire]').replaceChildren(...(state.guest ? [row('On this device', state.guest), row('In the account', state.account)] : [row('Carts', 'nothing tried yet')]));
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
      input.disabled = state.done.length > 0;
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
