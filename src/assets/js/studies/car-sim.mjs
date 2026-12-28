// A made-up ride: metres on a small grid, one reading every 8 seconds.
export const ROUTE = [[20, 170], [20, 60], [170, 60], [170, 140], [280, 140]];
const SPEED = 10;
const EVERY = 8;
const VAGUE = 50;
const OLD = 12;
const LAST = 48;

const LEGS = ROUTE.slice(1).map((b, i) => {
  const a = ROUTE[i];
  return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
});
export const LENGTH = LEGS.reduce((sum, leg) => sum + leg.len, 0);

export function pointAt(d) {
  let rest = Math.min(Math.max(d, 0), LENGTH);
  for (const { a, b, len } of LEGS) {
    if (rest <= len) return { x: a[0] + ((b[0] - a[0]) * rest) / len, y: a[1] + ((b[1] - a[1]) * rest) / len };
    rest -= len;
  }
  const [x, y] = ROUTE.at(-1);
  return { x, y };
}

// Nearest point on the route: how far along it is, and how far away.
export function project(p) {
  let before = 0;
  let best = null;
  for (const { a, b, len } of LEGS) {
    const k = Math.min(Math.max(((p.x - a[0]) * (b[0] - a[0]) + (p.y - a[1]) * (b[1] - a[1])) / (len * len), 0), 1);
    const away = Math.hypot(p.x - a[0] - (b[0] - a[0]) * k, p.y - a[1] - (b[1] - a[1]) * k);
    if (!best || away < best.away) best = { d: before + k * len, away };
    before += len;
  }
  return best;
}

export const truth = (s) => pointAt(s.t * SPEED);
export const clock = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
export const age = (s) => s.t - s.held.at(-1).taken;
export const stale = (s) => s.honest && s.held.length > 0 && age(s) > OLD;

const say = (s, text, kind = 'info') => s.log.push({ text: `${clock(s.t)} ${text}`, kind });

function send(s, taken) {
  if (s.fault === 'tunnel' && taken > 8 && taken < 32) return;
  const at = pointAt(taken * SPEED);
  const wild = s.fault === 'wild' && taken === 16;
  if (wild) at.y += 75;
  const late = s.fault === 'late' && taken === 16;
  s.flight.push({ ...at, taken, accuracy: wild ? 150 : 8, arrive: taken + (late ? 16 : 1) });
}

function receive(s, r) {
  const newest = s.held.at(-1);
  if (s.vague && r.accuracy > VAGUE) return say(s, `Ignored a vague reading, give or take ${r.accuracy} m`, 'good');
  if (s.order && newest && r.taken < newest.taken) return say(s, `Ignored the reading from ${clock(r.taken)}: a newer one is here`, 'good');
  s.held.push(r);
  return say(s, `Reading from ${clock(r.taken)} arrived${r.accuracy > VAGUE ? `, give or take ${r.accuracy} m` : ''}`, r.accuracy > VAGUE ? 'bad' : 'info');
}

function draw(s) {
  const target = s.held.at(-1);
  if (!target) return;
  const was = s.car;
  const goal = s.road ? project(target) : null;
  let next;
  if (!was || !s.slide) {
    next = s.road ? pointAt(goal.d) : { x: target.x, y: target.y };
  } else if (s.road) {
    const from = project(was).d;
    const step = Math.max(12, Math.abs(goal.d - from) / 8);
    next = pointAt(Math.abs(goal.d - from) <= step ? goal.d : from + Math.sign(goal.d - from) * step);
  } else {
    const gap = Math.hypot(target.x - was.x, target.y - was.y);
    const k = gap ? Math.min(1, Math.max(12, gap / 8) / gap) : 0;
    next = { x: was.x + (target.x - was.x) * k, y: was.y + (target.y - was.y) * k };
  }
  const here = project(next);
  if (here.away > 7 && !s.offRoad) say(s, 'The car on screen left the road', 'bad');
  if (here.away > 7) s.offRoad += 1;
  s.reversing = Boolean(was) && here.d < project(was).d - 3;
  if (s.reversing) {
    if (!s.backwards) say(s, 'The car on screen moved backwards', 'bad');
    s.backwards += 1;
  }
  s.car = next;
  s.trail.push(next);
}

function tick(s) {
  s.t += 1;
  if (s.t % EVERY === 0 && s.t <= LAST) send(s, s.t);
  const due = s.flight.filter((r) => r.arrive <= s.t).sort((a, b) => a.arrive - b.arrive);
  s.flight = s.flight.filter((r) => r.arrive > s.t);
  for (const r of due) receive(s, r);
  draw(s);
}

export function start() {
  const s = { t: 0, fault: 'none', slide: false, road: false, order: false, vague: false, honest: false, flight: [], held: [], car: null, trail: [], reversing: false, offRoad: 0, backwards: 0, log: [] };
  send(s, 0);
  tick(s);
  return s;
}

export function apply(state, action) {
  if (action === 'reset') return start();
  // The same choices, from the beginning of the ride.
  if (action === 'again') {
    const { fault, slide, road, order, vague, honest } = state;
    return { ...start(), fault, slide, road, order, vague, honest };
  }
  const s = structuredClone(state);
  const [verb, value] = action.split(':');
  if (verb === 'fault') s.fault = value;
  if (['slide', 'road', 'order', 'vague', 'honest'].includes(verb)) s[verb] = value === 'on';
  if (verb === 'wait') for (let i = 0; i < Number(value) && s.t < 60; i += 1) tick(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, start());
