import { run, apply, can } from './bank-sim.mjs';

const WRONG = { frozen: 'the button is stuck', thanked: 'thanked for a cancelled payment', lost: 'asked to sign in again', nested: 'the shop is inside the bank box' };

const SCREENS = {
  basket: ['Boots, \u00a384', 'Ready to pay'],
  bank: ['Harbour Bank', 'Approve \u00a384 to Cobble?'],
  waiting: ['Boots, \u00a384', 'Taking you to your bank\u2026'],
  thanks: ['Thank you for your order!'],
  paid: ['Paid', 'Your boots are on the way'],
  retry: ['Payment not made', 'Try another way to pay'],
  signin: ['Sign in to Cobble', 'Your basket is empty'],
  nested: ['Boots, \u00a384', 'Waiting for your bank\u2026'],
};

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
    const { screen } = state;
    const lines = screen === 'bank' && state.framed ? SCREENS.basket : SCREENS[screen];
    const parts = lines.map((text, i) => el('p', i ? '' : 'cobble__head', text));
    if (state.framed && (screen === 'bank' || screen === 'nested')) {
      const box = el('div', 'cobble__frame');
      const inside = screen === 'bank' ? SCREENS.bank : ['Cobble', 'Thank you for your order!'];
      box.append(...inside.map((text, i) => el('p', i ? '' : 'cobble__head', text)));
      parts.push(box);
    }
    $('[data-screen]').replaceChildren(...parts);
    const where = screen !== 'bank' ? 'Cobble' : state.framed ? 'Cobble' : 'Harbour Bank';
    $('[data-where]').textContent = where;
    const started = state.log.length > 0;
    const home = started && screen !== 'bank';
    const way = !started ? 'not started' : state.framed ? 'the bank in a frame' : 'a full page to the bank';
    const back = !home ? 'not yet' : screen === 'waiting' ? 'Back button' : state.framed ? 'inside the frame' : state.post ? 'a form post from the bank' : 'a redirect from the bank';
    $('[data-wire]').replaceChildren(row('Going', way), row('Coming back', back));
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
      input.disabled = started;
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
