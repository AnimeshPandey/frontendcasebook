export const LIFE = 10;
export const GAP = 5;
const CROWD = 30;
const LETTERS = 30;

const fresh = (keep = {}) => ({
  throttle: false, stop: false, expire: false, clear: false, cap: false, ...keep,
  t: 0, draft: false, alive: true, heard: 0, typingAt: null, crowdAt: null, signals: 0, messages: 0, log: [],
});

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

const live = (s, at) => at !== null && (!s.expire || s.t - at < LIFE);

// Who Priya's phone believes is typing right now.
export function typers(s) {
  const names = live(s, s.typingAt) ? ['Sam'] : [];
  if (live(s, s.crowdAt)) for (let i = 1; i <= CROWD; i += 1) names.push(`Guest ${i}`);
  return names;
}

export function line(s) {
  const names = typers(s);
  if (!names.length) return '';
  if (names.length === 1) return `${names[0]} is typing…`;
  if (s.cap && names.length > 2) return 'Several people are typing…';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are typing…`;
}

export const online = (s) => !s.expire || s.alive || s.t - s.heard < 3 * LIFE;

function stopped(s) {
  s.typingAt = null;
  s.signals += 1;
  say(s, "Sam's phone said he stopped", 'ok');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'again') {
    const { throttle, stop, expire, clear, cap } = state;
    return fresh({ throttle, stop, expire, clear, cap });
  }
  const s = { ...state, log: [...state.log] };
  if (arg) s[verb] = arg === 'on';
  else if (verb === 'type' && s.alive) {
    const took = 6;
    const sent = s.throttle ? Math.ceil(took / GAP) : LETTERS;
    s.t += took;
    s.signals += sent;
    s.draft = true;
    s.heard = s.t;
    s.typingAt = s.t;
    say(s, `Sam typed ${LETTERS} letters. His phone sent ${sent} signals`, s.throttle ? 'ok' : 'note');
  } else if (verb === 'erase' && s.alive && s.draft) {
    s.draft = false;
    s.heard = s.t;
    say(s, 'Sam rubbed it all out');
    if (s.stop) stopped(s);
  } else if (verb === 'send' && s.alive && s.draft) {
    s.draft = false;
    s.heard = s.t;
    s.messages += 1;
    say(s, "Sam's message arrived", 'ok');
    if (s.clear) s.typingAt = null;
  } else if (verb === 'die' && s.alive) {
    s.alive = false;
    say(s, "Sam's phone ran out of battery. It said nothing", 'bad');
  } else if (verb === 'wait') {
    s.t += 60;
    say(s, 'A minute passed');
    if (s.alive && s.draft && s.stop && s.typingAt !== null) stopped(s);
  } else if (verb === 'crowd') {
    s.crowdAt = s.t;
    say(s, `${CROWD} people in the group started typing`);
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
