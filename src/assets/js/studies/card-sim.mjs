const HOLIDAY = '4242424242424242';
const WORK = '378282246310005';
const TYPO = '4242424292424242';
const WRONG_AT = 8;

const fresh = (fixes) => ({
  caret: false, room: false, groups: false, fill: false, direct: false, ...fixes,
  digits: '', at: 0, meant: '', paid: false, route: null, server: null, note: '', wrong: [], log: [],
});

const say = (s, text, kind = '') => s.log.push({ text, kind });

const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const sizes = (s, digits = s.digits) => (s.groups && /^3[47]/.test(digits) ? [4, 6, 5] : [4, 4, 4, 4]);

export function format(s, digits = s.digits) {
  const parts = [];
  let from = 0;
  for (const size of sizes(s, digits)) {
    if (from >= digits.length) break;
    parts.push(digits.slice(from, from + size));
    from += size;
  }
  return parts.join(' ');
}

export const position = (s, count) => {
  const text = format(s);
  let seen = 0;
  let i = 0;
  while (i < text.length && seen < count) if (text[i++] !== ' ') seen++;
  return i;
};

const put = (s, digits, meant) => {
  Object.assign(s, { digits, meant, at: digits.length, paid: false, note: '' });
};

// A 16 character limit counts the spaces. Returns how many digits it cut.
const enter = (s, digits) => {
  const kept = s.room ? digits : format(s, digits).slice(0, 16).replace(/ /g, '');
  put(s, kept, digits === TYPO ? HOLIDAY : digits);
  return digits.length - kept.length;
};

const cut = (s, lost) => fail(s, 'cut', `The field stops at 16 characters, and ${lost === 1 ? 'one digit is' : `${lost} digits are`} missing`);

const ACTIONS = {
  type(s) {
    say(s, 'Rui types their card, with one digit wrong');
    const lost = enter(s, TYPO);
    if (lost) cut(s, lost);
  },
  fix(s) {
    if (s.digits[WRONG_AT] !== TYPO[WRONG_AT] || s.paid) return;
    s.note = '';
    const without = s.digits.slice(0, WRONG_AT) + s.digits.slice(WRONG_AT + 1);
    if (s.caret) {
      Object.assign(s, { digits: s.digits.slice(0, WRONG_AT) + HOLIDAY[WRONG_AT] + s.digits.slice(WRONG_AT + 1), at: WRONG_AT + 1 });
      return say(s, 'They fix the ninth digit, and the cursor stays beside it', 'ok');
    }
    Object.assign(s, { digits: without + HOLIDAY[WRONG_AT], at: without.length + 1 });
    fail(s, 'moved', 'They delete the wrong digit, the cursor jumps, and the new one lands at the end');
  },
  paste(s) {
    say(s, 'They paste the number from their notes', s.room ? 'ok' : '');
    const lost = enter(s, HOLIDAY);
    if (lost) cut(s, lost);
  },
  saved(s) {
    if (s.fill) {
      put(s, HOLIDAY, HOLIDAY);
      return say(s, 'The browser offers the saved card, and they tap it', 'ok');
    }
    put(s, '', HOLIDAY);
    fail(s, 'typing', 'Nothing is offered, so they have to find the card and type it');
  },
  work(s) {
    say(s, 'Rui types their work card, which has 15 digits');
    const lost = enter(s, WORK);
    if (lost) cut(s, lost);
  },
  pay(s) {
    if (!s.digits || s.paid) return;
    say(s, 'They press Pay');
    if (s.digits === WORK && !s.groups) {
      s.note = 'Number is too short';
      return fail(s, 'short', 'The form wants 16 digits and calls their 15 digit card too short');
    }
    if (s.digits !== s.meant) {
      s.note = s.digits.length < s.meant.length ? 'Number is too short' : 'Check the card number';
      return say(s, `The form says: ${s.note}`);
    }
    Object.assign(s, { paid: true, note: 'Paid' });
    s.route = s.direct ? 'token' : 'number';
    // A number once logged stays logged.
    s.server = s.server === 'number' ? 'number' : s.route;
    if (s.direct) return say(s, 'Paid. The shop gets a token, not the number', 'ok');
    fail(s, 'logged', 'Paid, and the shop has written the whole card number into its request log');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { caret, room, groups, fill, direct } = state;
  if (verb === 'restart') return fresh({ caret, room, groups, fill, direct });
  const s = structuredClone(state);
  if (arg && verb in { caret, room, groups, fill, direct }) {
    s[verb] = arg === 'on';
    s.note = s.paid ? s.note : '';
  } else ACTIONS[verb]?.(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());

export const summary = (s) => ({ field: format(s), paid: s.paid, server: s.server, wrong: s.wrong });
