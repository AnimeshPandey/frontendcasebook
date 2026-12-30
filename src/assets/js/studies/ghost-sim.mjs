const APP = ['through', 'match', 'wait', 'tab', 'word'];
const BASE = 'const total = ';
const GUESS = 'items.reduce(add, 0)';

const start = (kept) => ({ through: false, match: false, wait: false, tab: false, word: false, ...kept, code: BASE, ghost: '', asks: 0, done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

// Each thing to try begins on a fresh line.
const line = (s, code, ghost) => {
  s.code = code;
  s.ghost = ghost;
};

const actions = {
  pause(s) {
    line(s, BASE, GUESS);
    s.asks += 1;
    say(s, 'Chidi pauses, and a suggestion appears in grey');
  },
  along(s) {
    if (s.code !== BASE || s.ghost !== GUESS) actions.pause(s);
    line(s, `${BASE}it`, '');
    say(s, 'Chidi types i and t, the same letters as the suggestion');
    if (s.through) {
      s.ghost = GUESS.slice(2);
      return say(s, 'The rest of the suggestion stays where it was', 'ok');
    }
    s.asks += s.wait ? 1 : 2;
    fail(s, 'gone', 'The suggestion vanishes and is asked for again');
  },
  late(s) {
    line(s, `${BASE}pri`, '');
    s.asks += 1;
    say(s, 'Chidi types pri, then the answer for the old line arrives');
    if (s.match) return say(s, 'It no longer fits, so it is thrown away', 'ok');
    s.ghost = GUESS;
    fail(s, 'stale', 'An answer to the old line appears after the new text');
  },
  burst(s) {
    line(s, `${BASE}price * qty`, '');
    s.asks += s.wait ? 1 : 11;
    say(s, 'Chidi types eleven characters without stopping');
    if (s.wait) return say(s, 'One request goes out, after the pause', 'ok');
    fail(s, 'flood', 'Eleven requests for one line');
  },
  leave(s) {
    line(s, BASE, '');
    say(s, 'With nothing suggested, Chidi presses Tab to reach the Run button');
    if (s.tab) return say(s, 'Focus moves to the Run button', 'ok');
    s.code += '  ';
    fail(s, 'trap', 'The editor keeps Tab, and Chidi cannot get out');
  },
  one(s) {
    line(s, BASE, GUESS);
    s.asks += 1;
    say(s, 'Chidi wants only the word items from the suggestion');
    if (s.word) {
      line(s, `${BASE}items`, GUESS.slice(5));
      return say(s, 'One word goes in, and the rest stays', 'ok');
    }
    line(s, BASE + GUESS, '');
    fail(s, 'all', 'The whole line goes in, and has to be deleted');
  },
};

export const can = (s) => Object.fromEntries(Object.keys(actions).map((a) => [a, !s.done.includes(a)]));

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries(APP.map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before the first key.
  if (arg && APP.includes(verb)) s[verb] = s.done.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ ghost: s.ghost, asks: s.asks, wrong: s.wrong });
