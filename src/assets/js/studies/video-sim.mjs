// A pretend player and network, stepped in quarter seconds. State is a fold over actions.
export const LADDER = [
  { label: '234p', kbps: 145 },
  { label: '432p', kbps: 730 },
  { label: '540p', kbps: 2000 },
  { label: '720p', kbps: 4500 },
];
export const PIECE = 6;
export const AHEAD = 30;
const STEP = 0.25;
const NETS = { good: () => 12000, weak: () => 1500, none: () => 0, jumpy: (t) => (Math.floor(t / 7) % 2 ? 600 : 9000) };

export function start() {
  return { net: 'good', mode: 'adapt', time: 0, started: false, stalled: false, stalls: 0, frozen: 0, pieces: 0, last: 1, queue: [], loading: null, speeds: [], shown: [], log: [] };
}

export const buffered = (s) => s.queue.reduce((sum, p) => sum + p.left, 0);
export const playing = (s) => (s.queue.length ? s.queue[0].q : s.last);

export function pick(kbps, speeds, buffer) {
  if (!speeds.length) return 1;
  const recent = speeds.slice(-3);
  const estimate = recent.length / recent.reduce((sum, v) => sum + 1 / v, 0);
  const safe = kbps.reduce((best, rate, i) => (rate <= estimate * 0.8 ? i : best), 0);
  if (buffer < PIECE / 2) return 0;
  if (buffer < PIECE * 1.5) return Math.max(0, safe - 1);
  return safe;
}

export function step(s, chooser = pick) {
  const speed = NETS[s.net](s.time);
  s.time += STEP;

  if (!s.loading && buffered(s) <= AHEAD - PIECE) {
    const top = LADDER.length - 1;
    const q = s.mode === 'top' ? top : Math.min(top, Math.max(0, Math.trunc(chooser(LADDER.map((l) => l.kbps), [...s.speeds], buffered(s))) || 0));
    s.pieces += 1;
    s.loading = { n: s.pieces, q, size: LADDER[q].kbps * PIECE, left: LADDER[q].kbps * PIECE, took: 0 };
  }

  const load = s.loading;
  if (load) {
    load.left -= speed * STEP;
    load.took += STEP;
    if (load.left <= 0) {
      const took = load.took + load.left / speed;
      s.speeds.push(load.size / took);
      s.queue.push({ q: load.q, left: PIECE });
      s.log.push({ kind: 'good', text: `piece ${load.n}: ${LADDER[load.q].label} in ${took.toFixed(1)} s` });
      s.loading = null;
    }
  }

  if (s.queue.length) {
    s.started = true;
    s.stalled = false;
    const head = s.queue[0];
    head.left -= STEP;
    s.last = head.q;
    s.shown.push(head.q);
    if (head.left <= 1e-9) s.queue.shift();
  } else if (s.started) {
    if (!s.stalled) {
      s.stalls += 1;
      s.log.push({ kind: 'bad', text: `screen froze, waiting for piece ${s.pieces}` });
    }
    s.stalled = true;
    s.frozen += STEP;
  }
  return s;
}

export function apply(s, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') Object.assign(s, start());
  else if (verb === 'net') {
    s.net = arg;
    s.log.push({ kind: 'local', text: `network: ${arg}` });
  } else if (verb === 'mode') s.mode = arg;
  else if (verb === 'run') for (let i = 0; i < Number(arg) / STEP; i += 1) step(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, start());
