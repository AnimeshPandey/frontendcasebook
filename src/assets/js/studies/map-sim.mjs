export const BATCH = 9;
export const NAMES = { 14: ['Car park', 'Ridge path'], 15: ['Car park', 'Ridge path', 'Old mill', 'Mill pond', 'Mill lane'] };
// Names that fit at 15 without covering a more important one.
export const PLACED = ['Car park', 'Ridge path', 'Old mill'];

export const inView = (z, x) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => `${z}/${x + c}/${r}`));

export const parent = (key) => {
  const [z, x, y] = key.split('/').map(Number);
  return `${z - 1}/${x >> 1}/${y >> 1}`;
};

const start = (fixes) => ({ drop: false, scale: false, cache: false, retry: false, place: false, ...fixes, z: 14, x: 0, online: true, have: inView(14, 0), seen: inView(14, 0), queue: [], failed: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const view = (s) => inView(s.z, s.x);

export const cell = (s, key) => {
  if (s.have.includes(key)) return 'sharp';
  if (s.scale && s.have.includes(parent(key))) return 'soft';
  return s.failed.includes(key) ? 'failed' : 'blank';
};

export const count = (s) => view(s).reduce((n, key) => ({ ...n, [cell(s, key)]: (n[cell(s, key)] || 0) + 1 }), {});

const drawn = (s) => view(s).some((k) => ['sharp', 'soft'].includes(cell(s, k)));

export function names(s) {
  if (!drawn(s)) return [];
  if (s.x) return ['Far cairn'];
  return s.z === 14 || !s.place ? NAMES[s.z] : PLACED;
}

function clash(s) {
  if (!s.wrong.includes('names') && names(s).length > PLACED.length) fail(s, 'names', 'The new names print on top of each other');
}

function move(s, z, x) {
  s.z = z;
  s.x = x;
  const now = view(s);
  // Without a cache, only the tiles on screen, and their stand-ins, are kept.
  if (!s.cache) s.have = s.have.filter((k) => now.includes(k) || now.some((n) => parent(n) === k));
  if (s.drop) s.queue = s.queue.filter((k) => now.includes(k));
  // A failed tile is asked for again when it is next looked at.
  if (s.online) s.failed = s.failed.filter((k) => !now.includes(k));
  const missing = now.filter((k) => !s.have.includes(k) && !s.queue.includes(k) && !s.failed.includes(k));
  (s.online ? s.queue : s.failed).push(...missing);
}

const actions = {
  fling(s) {
    say(s, 'They flick the map far to the east');
    for (let step = 1; step <= 6; step++) move(s, s.z, s.x + 1);
  },
  back(s) {
    if (s.x === 0 || s.z !== 14) return;
    const before = view({ ...s, x: 0 }).filter((k) => s.seen.includes(k));
    move(s, s.z, 0);
    if (before.some((k) => !s.have.includes(k))) return fail(s, 'again', 'Tiles they saw a moment ago have to be fetched again');
    say(s, 'The car park is there at once', 'ok');
  },
  zoom(s) {
    if (s.z !== 14) return;
    say(s, 'They zoom in to find the path');
    const had = drawn(s);
    move(s, 15, s.x * 2);
    const now = view(s).map((k) => cell(s, k));
    const holes = now.some((c) => c === 'blank' || c === 'failed');
    if (had && !drawn(s)) fail(s, 'blank', s.online ? 'The screen goes blank while the closer tiles load' : 'The screen goes blank, and no closer tiles can come');
    else if (holes) say(s, 'Some of the screen has nothing to show');
    else say(s, 'The old tiles stay, stretched and soft', 'ok');
    clash(s);
  },
  wait(s) {
    if (!s.online || !s.queue.length) return;
    const got = s.queue.splice(0, BATCH);
    const now = view(s);
    for (const k of got) {
      if (!s.seen.includes(k)) s.seen.push(k);
      if (s.cache || now.includes(k)) s.have.push(k);
    }
    const waiting = now.some((k) => s.queue.includes(k));
    if (waiting && got.some((k) => !now.includes(k))) return fail(s, 'queue', 'Tiles they passed arrive first, and the ones on screen wait');
    say(s, `${got.length} tiles arrive`, 'ok');
    clash(s);
  },
  tunnel(s) {
    if (!s.online) return;
    s.online = false;
    s.failed.push(...s.queue.splice(0));
    say(s, 'They walk into a dip and the signal goes');
  },
  signal(s) {
    if (s.online) return;
    s.online = true;
    say(s, 'The signal comes back');
    const holes = view(s).filter((k) => s.failed.includes(k));
    if (!holes.length) return;
    const empty = holes.some((k) => cell(s, k) === 'failed');
    if (!s.retry) return fail(s, 'stuck', empty ? 'The signal is back and the holes stay' : 'The signal is back and the picture stays soft');
    s.failed = [];
    s.queue.push(...holes);
    say(s, 'The failed tiles are asked for again', 'ok');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const fixes = { drop: state.drop, scale: state.scale, cache: state.cache, retry: state.retry, place: state.place };
  if (verb === 'restart') return start(fixes);
  const s = { ...state, have: [...state.have], seen: [...state.seen], queue: [...state.queue], failed: [...state.failed], wrong: [...state.wrong], log: [...state.log] };
  // The boxes cannot change while requests are waiting.
  if (arg && verb in fixes) s[verb] = s.queue.length ? s[verb] : arg === 'on';
  else actions[verb]?.(s);
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ sharp: count(s).sharp || 0, waiting: s.queue.length, wrong: s.wrong });
