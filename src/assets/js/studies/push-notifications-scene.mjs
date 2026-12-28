import { run, apply, dead } from './push-sim.mjs';

const PERM = { default: 'not asked', granted: 'allowed', denied: 'blocked' };
const ASK = {
  ours: ['One message when the boots are back?', 'Yes, tell me', 'Not now'],
  browser: ['This site wants to send you notifications', 'Allow', 'Block'],
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const restocked = state.log.some((e) => e.text.startsWith('Boots are back'));
    $('[data-perm]').textContent = `Notifications: ${PERM[state.perm]}`;
    $('[data-stock]').textContent = restocked ? 'Back in stock' : 'Out of stock';
    $('[data-offer]').hidden = !!state.asking;
    $('[data-sheet]').hidden = !state.asking;
    const [question, yes, no] = ASK[state.asking || 'browser'];
    $('[data-question]').textContent = question;
    $('[data-yes]').textContent = yes;
    $('[data-no]').textContent = no;
    $('[data-notes]').replaceChildren(...Array.from({ length: Math.min(state.got, 3) }, () => {
      const li = document.createElement('li');
      li.textContent = 'Boots shop: your size is back';
      return li;
    }));
    $('[data-page]').hidden = !state.phone;
    $('[data-off]').hidden = state.phone;
    for (const k of ['sent', 'got', 'lost']) $(`[data-${k}]`).textContent = state[k];
    $('[data-holds]').textContent = state.server ? `Subscription ${state.server}` : 'Nothing';
    $('[data-uses]').textContent = state.sub ? `Subscription ${state.sub}` : 'Nothing';
    $('.holds').classList.toggle('is-dead', dead(state));
    const news = state.asking ? ASK[state.asking][0] : (state.log.at(-1)?.text ?? '');
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => {
      const li = document.createElement('li');
      li.className = `lane lane--${e.kind}`;
      li.textContent = e.text;
      return li;
    }));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
    // The pressed button may just have been hidden.
    if (focused?.closest('[hidden]')) $(state.asking ? '[data-yes]' : state.phone ? '[data-offer] button' : '[data-act="back"]').focus();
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
