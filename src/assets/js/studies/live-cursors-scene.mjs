import { run, apply, shownAt, motion, LAYOUTS } from './cursor-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const MOTION = { late: 'Running behind', jumps: 'Hopping', glides: 'Gliding' };

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const { phase, scrolled } = state;
    const visible = LAYOUTS.slice(scrolled ? 1 : 0).slice(0, 3);
    scene.querySelectorAll('[data-slot]').forEach((card, i) => {
      card.textContent = `Layout ${visible[i]}`;
    });
    const seen = shownAt(state);
    const ben = $('[data-ben]');
    ben.hidden = !seen;
    if (seen) {
      const slot = visible.indexOf(seen);
      ben.textContent = slot < 0 ? '◀ Ben' : '▲ Ben';
      ben.style.left = `${(Math.max(slot, 0) * 2 + 1) * (100 / 6)}%`;
      ben.classList.toggle('board__ben--glides', motion(state) === 'glides');
      ben.classList.toggle('board__ben--hops', motion(state) === 'jumps');
    }
    $('[data-view]').textContent = scrolled ? "Ines's view, scrolled" : "Ines's view";
    $('[data-wait]').hidden = phase !== 'pointed';
    $('[data-wrong]').disabled = scrolled;
    $('[data-seen]').textContent = seen ? `Layout ${seen}` : 'Nothing yet';
    $('[data-motion]').textContent = seen ? MOTION[motion(state)] : 'Not moving';
    $('[data-seen]').closest('.holds').classList.toggle('is-dead', !!seen && seen !== 'C');
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
    // The pressed control may just have gone.
    if (focused?.closest('[hidden]') || focused?.disabled) $('[data-point]').focus();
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
