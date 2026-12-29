export const ROWS = 5;
export const QUESTION = 'Do I cut the brown roots?';
export const ANSWER = 'Yes, only the soft ones.';
const CROWD = [
  ['leafy', 'so green!'], ['potter9', 'try 2 parts bark, 1 part perlite'], ['moss_m', 'hello from Pune'],
  ['rooted', 'mine has yellow leaves'], ['fern', 'first time here'],
];
const MINUTE = 1200;
const AWAY = 2400;
const KEEP = 200;
const STALLS = 2000;

const fresh = (fixes = {}) => ({
  hold: false, mine: false, cap: false, live: false, ...fixes,
  total: 40, first: 0, top: 40 - ROWS, held: null, reading: false, q: null, a: null, behind: null, skipped: 0, wrong: [], log: [],
});

const say = (s, text, kind = 'note') => s.log.push({ text, kind });
const fail = (s, what, text) => {
  if (!s.wrong.includes(what)) s.wrong.push(what);
  say(s, text, 'bad');
};

export const inPage = (s) => (s.behind ?? s.held ?? s.total) - s.first;
export const minutesBehind = (s) => Math.round((s.total - s.behind) / MINUTE);
// The class clock: 20 messages a second, starting 12 minutes in.
export const stamp = (i) => `${Math.floor((720 + i / 20) / 60)}:${String(Math.floor((720 + i / 20) % 60)).padStart(2, '0')}`;
export const unseen = (s) => (s.held === null ? 0 : s.total - s.held);
export const answered = (s) => s.a !== null && s.total > s.a;

export function message(s, i) {
  if (i === s.q) return { who: 'You', text: QUESTION, kind: 'mine' };
  if (i === s.a) return { who: 'Theo', text: ANSWER, kind: 'teacher' };
  const [who, text] = CROWD[i % CROWD.length];
  return { who, text, kind: 'crowd' };
}

const bottom = (s) => {
  if (s.cap) s.first = Math.max(s.first, s.total - KEEP);
  s.top = s.total - ROWS;
};

const lost = (s) => {
  if (s.q !== null && !s.mine && !s.reading && (s.q < s.top || s.q >= s.top + ROWS)) fail(s, 'mine', 'Her question and its answer are far up, out of sight');
};

function latest(s) {
  Object.assign(s, { reading: false, held: null, behind: null });
  bottom(s);
}

function arrive(s) {
  const waiting = s.q !== null && !answered(s);
  s.total += MINUTE;
  s.skipped = 0;
  if (waiting && answered(s)) say(s, 'Theo answers her question');
  if (s.behind !== null) return say(s, 'Another busy minute joins the queue she is still behind');
  if (s.reading && s.hold && s.held !== null) return say(s, `Her place stays, and ${unseen(s).toLocaleString('en')} new messages wait below`, 'ok');
  if (s.reading) {
    s.reading = false;
    s.held = null;
    fail(s, 'place', 'She was reading, and the new messages threw her to the bottom');
  } else say(s, 'A busy minute: 1,200 messages');
  bottom(s);
}

const ACTIONS = {
  ask(s) {
    if (s.q !== null) return;
    s.q = s.total;
    s.a = s.total + 30;
    s.total += 1;
    if (!s.reading && s.behind === null) bottom(s);
    say(s, `Sana asks: “${QUESTION}”`);
  },
  flood(s) {
    arrive(s);
    lost(s);
  },
  read(s) {
    if (s.reading) return;
    s.reading = true;
    s.skipped = 0;
    s.held = s.hold && s.behind === null ? s.total : null;
    s.top = Math.max(s.first, s.top - 2 * ROWS);
    say(s, 'She scrolls up to copy a soil mix someone posted');
  },
  latest(s) {
    latest(s);
    say(s, 'She jumps to the latest');
  },
  away(s) {
    say(s, 'She takes a call for two minutes');
    const before = s.total;
    const waiting = s.q !== null && !answered(s);
    s.total += AWAY;
    if (waiting && answered(s)) say(s, 'Theo answers her question');
    if (s.hold && s.held !== null) return say(s, `She is back where she was reading, with ${unseen(s).toLocaleString('en')} new below`, 'ok');
    s.held = null;
    if (s.live) {
      Object.assign(s, { reading: false, behind: null, skipped: AWAY, first: s.total - 50, top: s.total - ROWS });
      say(s, 'She is back at the newest message, and told that 2,400 went by', 'ok');
      return lost(s);
    }
    s.behind ??= before;
    fail(s, 'stale', 'She is back, and the app is still playing her the messages from before the call');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { hold, mine, cap, live } = state;
  if (verb === 'restart') return fresh({ hold, mine, cap, live });
  const s = structuredClone(state);
  if (verb in { hold, mine, cap, live } && arg) {
    s[verb] = arg === 'on';
    if (verb === 'hold' && s.hold && s.reading && s.behind === null) s.held ??= s.total;
    if (verb === 'cap' && s.cap && !s.reading && s.behind === null) bottom(s);
  } else ACTIONS[verb]?.(s);
  if (inPage(s) > STALLS && !s.wrong.includes('freeze')) fail(s, 'freeze', `${inPage(s).toLocaleString('en')} rows are in the page, and it stutters`);
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());

export const summary = (s) => ({ rows: inPage(s), waiting: unseen(s), wrong: s.wrong });
