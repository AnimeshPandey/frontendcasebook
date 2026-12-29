import { run, apply, says, heard, lies, shareButton } from './call-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const DONE = { headset: 'headset', press: 'sysMuted', revoke: 'revoked', bar: 'stopped' };

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const lie = lies(state);
    $('[data-mic]').textContent = says(state);
    $('[data-share]').textContent = shareButton(state);
    $('[data-me]').textContent = heard(state) ? 'Being heard' : 'Silent';
    $('[data-team]').textContent = state.stopped ? 'No screen to watch' : 'Watching her screen';
    $('[data-says]').textContent = says(state);
    $('[data-heard]').textContent = heard(state) ? 'Her voice' : 'Silence';
    $('[data-screen]').textContent = state.stopped ? 'Nothing' : 'Her screen';
    $('[data-says]').closest('.holds').classList.toggle('is-dead', lie.mic || lie.share);
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
    for (const button of scene.querySelectorAll('[data-wrong]')) button.disabled = state[DONE[button.dataset.act]] || (button.dataset.act === 'headset' && state.revoked);
    // The pressed control may just have gone.
    if (focused?.disabled) $('[data-mic]').focus();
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
