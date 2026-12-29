import { run, apply, STEPS } from './voice-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const SCREEN = { idle: 'Listening', speaking: 'Reading', stopped: 'Stopped', finished: 'Finished' };
const reached = (n) => (n ? `Step ${n} of ${STEPS.length}` : 'Nothing');

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const { phase, heard, server, repeated, speaker } = state;
    const speaking = phase === 'speaking';
    const after = phase === 'stopped' || phase === 'finished';
    $('[data-screen]').textContent = repeated ? `Repeating step ${repeated}` : SCREEN[phase];
    $('[data-steps]').replaceChildren(...STEPS.map((text, i) => {
      const n = i + 1;
      const now = repeated ? n === repeated : speaking && n === heard;
      const li = el('li', `step${n > heard ? ' step--unheard' : ''}${now ? ' step--now' : ''}`);
      li.append(el('span', '', `${n}. ${text}`));
      if (n > heard && phase !== 'idle') li.append(el('span', 'step__note', 'not heard'));
      return li;
    }));
    $('[data-ask]').hidden = speaking;
    for (const b of scene.querySelectorAll('[data-mid]')) b.hidden = !speaking;
    $('[data-after]').hidden = !after;
    $('[data-wrong]').disabled = speaking || speaker;
    $('[data-heard]').textContent = reached(heard);
    $('[data-server]').textContent = reached(server);
    $('[data-speaker]').textContent = speaker ? 'Loudspeaker' : 'Earpiece';
    $('[data-heard]').closest('.holds').classList.toggle('is-dead', after && heard !== server);
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) {
      box.checked = state[box.dataset.toggle];
      box.disabled = speaking;
    }
    // The pressed control may just have gone.
    if (focused?.closest('[hidden]') || focused?.disabled) $(speaking ? '[data-act="talk"]' : '[data-ask]').focus();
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
