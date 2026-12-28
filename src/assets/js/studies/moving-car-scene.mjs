import { run, apply, truth, clock, age, stale } from './car-sim.mjs';

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);
  let live = null;
  const button = $('[data-play]');
  const move = (el, p) => { el.style.transform = `translate(${p.x}px, ${p.y}px)`; };

  function paint() {
    $('[data-clock]').textContent = clock(state.t);
    move($('[data-car]'), state.car);
    move($('[data-truth]'), truth(state));
    $('[data-trail]').setAttribute('points', state.trail.map((p) => `${p.x},${p.y}`).join(' '));
    const old = stale(state);
    $('[data-car]').classList.toggle('is-stale', old);
    // Only a change is written, so a screen reader is not told the same thing each second.
    const text = old ? `Last seen ${age(state)} s ago` : 'Your car is on the way';
    if ($('[data-status]').textContent !== text) $('[data-status]').textContent = text;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => {
      const li = document.createElement('li');
      li.className = `lane lane--${e.kind}`;
      li.textContent = e.text;
      return li;
    }));
    lane.scrollTop = lane.scrollHeight;
    for (const r of scene.querySelectorAll('[name="study-gps"]')) r.checked = r.value === state.fault;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
  }

  const act = (a) => { state = apply(state, a); paint(); };
  function stop() {
    clearInterval(live);
    live = null;
    scene.classList.remove('is-live');
    button.textContent = 'Play';
    button.setAttribute('aria-pressed', 'false');
  }
  button.addEventListener('click', () => {
    if (live) return stop();
    if (state.t >= 60) state = run([]);
    button.textContent = 'Pause';
    button.setAttribute('aria-pressed', 'true');
    live = setInterval(() => {
      // Only a sliding app glides on screen; a jumping one must be seen to jump.
      scene.classList.toggle('is-live', state.slide);
      act('wait:1');
      if (state.t >= 60) stop();
    }, 500);
    return undefined;
  });
  scene.addEventListener('change', (e) => {
    if (e.target.name === 'study-gps') act(`fault:${e.target.value}`);
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    stop();
    act(a.dataset.act);
  });
  paint();

  return {
    show(actions) {
      stop();
      state = run(actions);
      paint();
    },
  };
}
