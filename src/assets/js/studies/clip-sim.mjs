// A made-up feed: 15 second clips, 0.3 MB a second, time in whole seconds.
export const LENGTH = 15;
export const MB = 0.3;
export const HEAD = 3;
const CUSHION = 4;
const AHEAD = 2;
// Seconds of video that arrive each second, shared between open downloads.
const SPEED = { fast: 6, slow: 2, saver: 2 };
const CLIPS = ['Dosa flip', 'Rain on the tram', 'Puppy meets mirror', 'Chai in four moves', 'Bike trick', 'Night market', 'Paper crane', 'Goal from halfway'];

export const name = (i) => CLIPS[i % CLIPS.length];
export const has = (s, i) => s.have[i] || 0;
export const used = (s) => Object.values(s.have).reduce((sum, n) => sum + n, 0) * MB;
export const unwatched = (s) => Math.max(0, used(s) - s.watched * MB);
export const waiting = (s) => s.pos < LENGTH && has(s, s.at) < s.pos + 1;

const say = (s, text, kind = 'info') => s.log.push({ text: `${s.t} s: ${text}`, kind });

// Seconds of the clip on screen worth holding.
const onScreen = (s) => (s.short ? Math.min(LENGTH, s.pos + CUSHION) : LENGTH);

function plan(s) {
  const want = { [s.at]: onScreen(s) };
  if (s.ahead && !(s.respect && s.net === 'saver')) {
    for (let i = s.at + 1; i <= s.at + AHEAD; i += 1) want[i] = s.short ? HEAD : LENGTH;
  }
  for (const [i, upTo] of Object.entries(s.want)) {
    if (i in want) continue;
    if (!s.cancel) want[i] = upTo;
    else if (has(s, i) < upTo) say(s, `Cancelled ${name(Number(i))}`, 'good');
  }
  for (const [i, upTo] of Object.entries(want)) {
    if (upTo <= (s.want[i] || 0) || has(s, i) >= upTo) continue;
    say(s, `Asked for ${name(Number(i))}, ${upTo === LENGTH ? 'all of it' : `up to ${upTo} s`}`);
  }
  s.want = want;
}

function tick(s) {
  s.t += 1;
  // Play what had already arrived, then fetch.
  if (waiting(s)) {
    if (!s.stalled) say(s, `Black screen on ${name(s.at)}`, 'bad');
    s.stalled = true;
    s.waited += 1;
  } else if (s.pos < LENGTH) {
    s.stalled = false;
    s.pos += 1;
    s.watched += 1;
  }
  s.want[s.at] = onScreen(s);
  let link = SPEED[s.net];
  const open = Object.keys(s.want).map(Number).filter((i) => has(s, i) < s.want[i]);
  if (!s.short) {
    // Left alone, every download takes an equal share of the link.
    for (const i of open) s.have[i] = Math.min(s.want[i], has(s, i) + SPEED[s.net] / open.length);
    return;
  }
  // Nearest first: the clip on screen, the ones ahead, then anything already passed.
  const rank = (i) => (i < s.at ? Infinity : i - s.at);
  for (const i of open.sort((a, b) => rank(a) - rank(b))) {
    const give = Math.min(link, s.want[i] - has(s, i));
    s.have[i] = has(s, i) + give;
    link -= give;
  }
}

const fresh = (keep = {}) => {
  const s = { net: 'slow', ahead: false, short: false, cancel: false, respect: false, ...keep, t: 0, at: 0, pos: 0, waited: 0, watched: 0, stalled: false, have: {}, want: {}, log: [] };
  plan(s);
  return s;
};

export function apply(s, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { net, ahead, short, cancel, respect } = s;
  if (verb === 'again') return fresh({ net, ahead, short, cancel, respect });
  const next = { ...s, have: { ...s.have }, want: { ...s.want }, log: [...s.log] };
  if (verb === 'wait') {
    for (let i = 0; i < Number(arg); i += 1) tick(next);
    return next;
  }
  if (verb === 'swipe') {
    next.at += 1;
    next.pos = 0;
    next.stalled = false;
    say(next, `Swiped to ${name(next.at)}`);
  } else {
    if (verb === 'fault') next.net = arg;
    else next[verb] = arg === 'on';
    // Before time starts, a choice replaces the plan; nothing is in flight yet.
    if (next.t === 0) Object.assign(next, { want: {}, log: [] });
  }
  plan(next);
  return next;
}

export const run = (actions) => actions.reduce(apply, fresh());
