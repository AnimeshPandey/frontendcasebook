export const SITTING = 32;
export const FILM = 180;
const EVERY = 5;
const ON_TV = 45;
const DAY = 1440;

const fresh = (keep = {}) => ({
  every: false, hidden: false, queue: false, newest: false, age: false, ...keep,
  t: 0, online: true, skew: 0, phone: 0, seen: 0, open: false, unsent: null, truth: 0,
  held: { pos: 0, at: 0, from: null }, log: [],
});

export const wrong = (s) => s.held.pos !== s.truth;

// The place the phone can offer: with no signal, only what it saw or kept itself.
export const shown = (s) => {
  if (s.open) return s.phone;
  return s.online ? s.held.pos : (s.unsent?.pos ?? s.seen);
};

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

// What the service does with a report of where someone got to.
function arrive(s, report) {
  const at = s.age ? report.real : report.real + report.skew;
  if (s.newest && at < s.held.at) return say(s, `Service ignored minute ${report.pos} from the ${report.from}: it looks older`);
  s.held = { pos: report.pos, at, from: report.from };
  if (report.from === 'phone') s.seen = report.pos;
  say(s, `Service now holds minute ${report.pos}, from the ${report.from}`, 'ok');
}

function save(s, pos) {
  const report = { pos, real: s.t, skew: s.skew, from: 'phone' };
  if (s.online) return arrive(s, report);
  if (s.queue) {
    s.unsent = report;
    say(s, `No signal. The phone kept minute ${pos} to send later`);
  } else say(s, `No signal. Minute ${pos} was dropped`, 'bad');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'again') {
    const { every, hidden, queue, newest, age } = state;
    return fresh({ every, hidden, queue, newest, age });
  }
  const s = { ...state, log: [...state.log] };
  if (arg) s[verb] = arg === 'on';
  else if (verb === 'watch') {
    if (!s.open) {
      s.phone = shown(s);
      s.seen = s.phone;
    }
    s.open = true;
    const from = s.phone;
    s.t += SITTING;
    s.phone = Math.min(FILM, from + SITTING);
    s.truth = s.phone;
    say(s, `He watched on the phone to minute ${s.phone}`);
    if (s.every) {
      s.t -= SITTING % EVERY;
      save(s, Math.min(FILM, from + SITTING - (SITTING % EVERY)));
      s.t += SITTING % EVERY;
    }
  } else if (verb === 'swipe' && s.open) {
    s.open = false;
    say(s, 'He swiped the app away');
    if (s.hidden) save(s, s.phone);
  } else if (verb === 'die' && s.open) {
    s.open = false;
    say(s, 'The battery ran out. The app got no warning', 'bad');
  } else if (verb === 'offline') {
    if (s.online) s.seen = s.held.pos;
    s.online = false;
    say(s, 'The train went into a tunnel. No signal');
  } else if (verb === 'online' && !s.online) {
    s.online = true;
    say(s, 'The signal came back');
    if (s.unsent) {
      const report = s.unsent;
      s.unsent = null;
      arrive(s, report);
    }
  } else if (verb === 'tv') {
    if (s.open) {
      s.open = false;
      say(s, 'He put the phone down');
      if (s.hidden) save(s, s.phone);
    }
    s.t += ON_TV;
    const pos = Math.min(FILM, s.held.pos + ON_TV);
    s.truth = pos;
    say(s, `That evening the TV started at minute ${s.held.pos} and played to ${pos}`);
    arrive(s, { pos, real: s.t, skew: 0, from: 'TV' });
  } else if (verb === 'clock') {
    s.skew = DAY;
    say(s, "The phone's clock is a day ahead", 'bad');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
