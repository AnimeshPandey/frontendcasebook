import { run, apply, call, label } from './grid-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function face(p, frozen) {
    const note = label(p, frozen);
    const li = el('li', `face${p.speaking ? ' face--talk' : ''}${p.speaking && state.speaker ? ' face--big' : ''}${p.layer === 'off' ? ' face--off' : ''}${note === 'Frozen' ? ' face--dead' : ''}`);
    li.append(el('b', '', p.speaking ? `${p.name}, talking` : p.name), el('span', 'face__note', note));
    return li;
  }

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const { people, link, need, frozen } = call(state);
    const hidden = people.filter((p) => !p.visible).length;
    const faces = people.filter((p) => p.visible).map((p) => face(p, frozen));
    if (hidden) faces.push(el('li', 'face face--off', `${hidden} more, not sent`));
    $('[data-faces]').replaceChildren(...faces);
    $('[data-screen]').textContent = `${people.length + 1} in the call`;
    $('[data-need]').textContent = `${need} kbps`;
    $('[data-link]').textContent = `${link} kbps`;
    $('[data-voice]').textContent = frozen ? 'Breaking up' : 'Clear';
    $('[data-need]').closest('.holds').classList.toggle('is-dead', frozen);
    for (const b of scene.querySelectorAll('[data-wrong]')) b.disabled = state[b.dataset.act] || (b.dataset.act === 'weak' && state.worse);
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
    // A used button is disabled; keep focus in the demo.
    if (focused?.disabled) (scene.querySelector('[data-wrong]:not(:disabled)') ?? $('[data-act="restart"]')).focus();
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
