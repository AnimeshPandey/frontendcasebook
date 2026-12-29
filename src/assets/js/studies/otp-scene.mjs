import { run, apply, offered, latest } from './otp-sim.mjs';

const WRONG = { boxes: 'a pasted code filled one box', nofill: 'no code was offered', cut: 'the last digit was cut off', twice: 'a good code was refused as used', old: 'an old code, and no reason given' };
const spaced = (code) => `${code.slice(0, 3)} ${code.slice(3)}`;

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint(from = state.log.length - 1) {
    $('[data-messages]').replaceChildren(...state.codes.map((code) => el('li', '', `Parcela code: ${spaced(code)}`)));
    const field = $('[data-field]');
    field.className = state.one ? 'otp__field' : 'otp__boxes';
    field.replaceChildren(...(state.one ? [el('span', '', state.field)] : [...Array(6).keys()].map((i) => el('span', '', state.field[i] || ''))));
    field.setAttribute('aria-label', `${state.one ? 'One code field' : 'Six boxes'}: ${state.field || 'empty'}`);
    $('[data-offer]').textContent = offered(state) ? `Offered above the keyboard: ${latest(state)}` : '';
    $('[data-note]').textContent = state.note;
    const row = el('li', 'wire__row');
    row.append(el('strong', '', 'Codes sent to check'), el('span', '', String(state.sends)));
    $('[data-wire]').replaceChildren(row);
    $('[data-signed]').textContent = !state.signed ? 'No' : state.note === 'Wrong code' ? 'Yes, but the screen says no' : 'Yes';
    $('[data-wrong]').textContent = state.wrong.map((w) => WRONG[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    const heard = $('[data-say]');
    // A repeated sentence is only read again if the text changes.
    heard.textContent = news && heard.textContent === news ? `${news}\u00a0` : news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    const off = { tap: state.signed, paste: state.signed, resend: state.signed || state.codes.length > 1, old: state.signed || state.codes.length < 2 };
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
