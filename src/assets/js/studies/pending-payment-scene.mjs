import { PRICE, run, apply } from './payment-sim.mjs';

const SAYS = {
  ready: 'Not paid yet',
  paid: 'Paid. Your ticket is ready.',
  failed: 'Payment failed. Please try again.',
  checking: 'Checking your payment. Please don’t pay again.',
  closed: 'App closed',
};
const SIGNAL = { 'lost-request': 'Signal drops', 'lost-reply': 'Signal drops', slow: 'Slow bank' };

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  const item = (text, kind) => {
    const li = document.createElement('li');
    if (kind) li.className = `lane lane--${kind}`;
    li.textContent = text;
    return li;
  };

  function paint() {
    const { screen, charges } = state;
    $('[data-view]').dataset.view = screen;
    $('[data-state]').textContent = SAYS[screen];
    for (const el of [$('[data-what]'), $('[data-price]')]) el.hidden = screen === 'closed';
    const pay = $('[data-act="pay"]');
    pay.hidden = !['ready', 'failed'].includes(screen);
    pay.textContent = screen === 'failed' ? 'Try again' : `Pay ₹${PRICE}`;
    $('[data-act="check"]').hidden = screen !== 'checking';
    $('[data-act="open"]').hidden = screen !== 'closed';
    $('[data-act="close"]').hidden = screen === 'closed';
    $('[data-signal-label]').textContent = SIGNAL[state.fault] ?? 'Signal';
    const times = charges.length;
    $('[data-taken]').textContent = times ? `₹${times * PRICE} taken${times > 1 ? `, ${times} times for one ticket` : ''}` : 'Nothing taken';
    $('[data-cam="bank"]').classList.toggle('is-bad', times > 1);
    $('[data-charges]').replaceChildren(...charges.map((id) => item(`₹${PRICE} for ${id}`)));
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => item(e.text, e.kind)));
    lane.scrollTop = lane.scrollHeight;
    for (const r of scene.querySelectorAll('[name="study-fault"]')) r.checked = r.value === state.fault;
    $('[data-toggle="honest"]').checked = state.honest;
    $('[data-toggle="sameid"]').checked = state.sameId;
  }

  const act = (a) => { state = apply(state, a); paint(); };
  scene.addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
    if (e.target.name === 'study-fault') act(`fault:${e.target.value}`);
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
