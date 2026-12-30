const APP = ['ask', 'left', 'steady', 'why', 'honest'];

const start = (kept) => ({ ask: false, left: false, steady: false, why: false, honest: false, fast: false, ...kept, away: 0, shown: null, note: '', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const minutes = (n) => (n === null ? 'Not ordered' : n <= 0 ? 'Arriving now' : `${n} min`);

export const can = (s) => ({
  order: s.shown === null,
  away: s.shown !== null && !s.done.includes('away'),
  wobble: s.away > 0 && !s.done.includes('wobble'),
  detour: s.away > 0 && !s.done.includes('detour'),
  quiet: s.away > 0 && !s.done.includes('quiet'),
});

// Without minutes left, a fast phone takes five off every reply.
const reads = (s, n) => Math.max(0, n - (s.fast && !s.left ? 5 : 0));

const draw = (s, n) => {
  s.shown = reads(s, n);
  s.note = '';
};

const actions = {
  order(s) {
    s.away = 12;
    draw(s, s.away);
    say(s, 'Ines orders. The rider is 12 minutes away');
    if (!s.fast) return;
    if (s.left) return say(s, 'Minutes left are sent, so the phone\u2019s clock does not matter', 'ok');
    fail(s, 'clock', 'Their phone is five minutes fast, so 12 minutes reads as 7');
  },
  away(s) {
    const gone = Math.min(12, s.away);
    s.away -= gone;
    say(s, `Ines uses another app for ${gone} minutes and comes back`);
    if (s.ask) {
      draw(s, s.away);
      return say(s, 'Noodlecart asks again and shows the new time', 'ok');
    }
    // The paused page only counted one of those minutes.
    s.shown = Math.max(0, s.shown - 1);
    if (s.shown > s.away) fail(s, 'drift', 'The phone paused the page, and the count barely moved');
    else say(s, 'The count is not behind this time');
  },
  wobble(s) {
    say(s, 'Four estimates arrive, each a minute either side of the last');
    if (!s.steady) {
      draw(s, s.away + 1);
      return fail(s, 'flicker', 'The number jumps up and down four times');
    }
    if (Math.abs(s.shown - reads(s, s.away)) >= 2) {
      draw(s, s.away);
      return say(s, 'They are far from the count, so the number moves to them', 'ok');
    }
    s.note = '';
    say(s, 'A minute either way leaves the number alone', 'ok');
  },
  detour(s) {
    s.away += 8;
    draw(s, s.away);
    say(s, 'A road is closed, and the rider is 8 minutes further off');
    if (!s.why) return fail(s, 'jump', 'The number leaps with no reason given');
    s.note = 'Road closed, taking another way';
    say(s, 'Noodlecart shows the new time and says why', 'ok');
  },
  quiet(s) {
    say(s, 'No update arrives for five minutes, and the rider is stuck');
    if (s.honest) {
      s.note = 'No update for 5 min';
      return say(s, 'Noodlecart stops counting and says so', 'ok');
    }
    const before = s.shown;
    s.shown = Math.max(0, s.shown - 5);
    if (s.shown < before) fail(s, 'guess', 'The number keeps falling with nothing behind it');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries([...APP, 'fast'].map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before ordering.
  if (arg && verb in kept) s[verb] = s.shown === null ? arg === 'on' : s[verb];
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ shown: s.shown, wrong: s.wrong });
