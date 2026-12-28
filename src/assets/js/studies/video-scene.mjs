import { LADDER, run, apply, buffered, playing } from './video-sim.mjs';

// Picture widths per size; far apart so the difference shows on a small screen.
const WIDTH = [48, 96, 192, 640];

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  const screen = $('[data-screen]').getContext('2d');
  const small = document.createElement('canvas');
  const still = () => window.CasebookPrefs?.reducedMotion() ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state = run([]);
  let live = null;
  let frame = 0;
  let seen = false;

  function picture() {
    const w = WIDTH[playing(state)];
    const h = Math.round((w * 9) / 16);
    small.width = w;
    small.height = h;
    const c = small.getContext('2d');
    c.scale(w / 320, h / 180);
    const oval = (x, y, rx, ry, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
      c.fill();
    };
    c.fillStyle = 'oldlace';
    c.fillRect(0, 0, 320, 180);
    c.fillStyle = 'dimgray';
    c.fillRect(0, 120, 320, 60);
    oval(150, 118, 96, 42, 'black');
    c.fillStyle = 'black';
    c.fillRect(236, 108, 70, 12);
    oval(150, 112, 82, 30, 'goldenrod');
    oval(150, 110, 64, 21, 'gold');
    for (let i = 0; i < 18; i += 1) oval(108 + ((i * 37) % 86), 100 + ((i * 13) % 22), 2, 1.2, 'saddlebrown');
    const turn = frame / 8;
    c.strokeStyle = 'peru';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(150 + Math.cos(turn) * 36, 110 + Math.sin(turn) * 10);
    c.lineTo(226 + Math.cos(turn) * 14, 40 + Math.sin(turn) * 6);
    c.stroke();
    c.strokeStyle = 'silver';
    c.lineWidth = 2;
    for (let s = 0; s < 3; s += 1) {
      c.beginPath();
      for (let y = 0; y <= 50; y += 5) c.lineTo(110 + s * 36 + Math.sin((y + frame * 3) / 9 + s) * 6, 76 - y);
      c.stroke();
    }
    c.fillStyle = 'white';
    c.fillRect(10, 148, 186, 22);
    c.fillStyle = 'black';
    c.font = '13px sans-serif';
    c.fillText('Step 3: add 1 tsp of cumin', 18, 163);
    screen.imageSmoothingEnabled = false;
    screen.drawImage(small, 0, 0, 640, 360);
  }

  function paint() {
    picture();
    const started = state.started;
    $('[data-quality]').textContent = started ? `${state.stalled ? 'Frozen on' : 'Playing'} ${LADDER[playing(state)].label}` : 'Not playing yet';
    $('[data-wait]').hidden = !state.stalled;
    const held = buffered(state);
    $('[data-seconds]').textContent = `${Math.round(held)} s`;
    $('[data-pieces]').replaceChildren(...state.queue.map((p) => {
      const li = document.createElement('li');
      li.className = `piece piece--${p.q}`;
      li.style.setProperty('--seconds', p.left);
      li.textContent = LADDER[p.q].label;
      return li;
    }));
    const load = state.loading;
    $('[data-fetching]').textContent = load ? `Fetching piece ${load.n} at ${LADDER[load.q].label}` : 'Not fetching';
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => {
      const li = document.createElement('li');
      li.className = `lane lane--${e.kind}`;
      li.textContent = e.text;
      return li;
    }));
    lane.scrollTop = lane.scrollHeight;
    for (const r of scene.querySelectorAll('[name="study-net"]')) r.checked = r.value === state.net;
    $('[data-fixed]').checked = state.mode === 'top';
  }

  const act = (a) => { state = apply(state, a); paint(); };
  const button = $('[data-play]');
  function stop() {
    clearInterval(live);
    live = null;
    button.textContent = 'Play';
    button.setAttribute('aria-pressed', 'false');
  }
  button.addEventListener('click', () => {
    if (live) return stop();
    button.textContent = 'Pause';
    button.setAttribute('aria-pressed', 'true');
    live = setInterval(() => act('run:0.5'), 100);
    return undefined;
  });
  scene.addEventListener('change', (e) => {
    if (e.target.name === 'study-net') act(`net:${e.target.value}`);
    if (e.target.matches('[data-fixed]')) act(`mode:${e.target.checked ? 'top' : 'adapt'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'reset') stop();
    act(a.dataset.act);
  });

  // The pan keeps moving while the video plays and is on screen.
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; }).observe(screen.canvas);
  setInterval(() => {
    if (!seen || document.hidden || !state.started || state.stalled || still()) return;
    frame += 1;
    picture();
  }, 120);
  paint();

  return {
    show(actions) {
      stop();
      state = run(actions);
      paint();
    },
  };
}
