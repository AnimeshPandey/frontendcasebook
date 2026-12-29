export const FIRST = '480613';
export const SECOND = '917204';

const start = (fixes) => ({ one: false, auto: false, clean: false, once: false, newest: false, ...fixes, codes: [FIRST], sent: [], field: '', note: '', sends: 0, signed: false, wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const latest = (s) => s.codes.at(-1);
export const offered = (s) => s.auto && !s.signed;

function enter(s, code) {
  s.field = code;
  if (s.once && s.sent.includes(code)) return say(s, 'That code was already tried, so nothing is sent', 'ok');
  s.sent.push(code);
  const times = s.once ? 1 : 2;
  s.sends += times;
  if (code !== latest(s)) {
    if (!s.newest) {
      s.note = 'Wrong code';
      return fail(s, 'old', 'It says only "Wrong code", and they cannot tell why');
    }
    s.note = 'That code was replaced. Use the newest message';
    return say(s, 'It says the code was replaced', 'ok');
  }
  s.signed = true;
  if (times === 2) {
    s.note = 'Wrong code';
    return fail(s, 'twice', 'The first request signs them in. The second is refused as used, and they see that answer');
  }
  s.note = 'Signed in';
  say(s, 'The code is accepted', 'ok');
}

function boxes(s, code) {
  s.field = code[0];
  s.note = '';
  fail(s, 'boxes', 'Only the first box fills');
}

const actions = {
  tap(s) {
    if (!s.auto) {
      s.note = '';
      return fail(s, 'nofill', 'Nothing is offered above the keyboard, so they must type it');
    }
    say(s, 'They tap the code above the keyboard');
    if (!s.one) return boxes(s, latest(s));
    enter(s, latest(s));
  },
  paste(s) {
    say(s, 'They copy the code from the message and paste it');
    if (!s.one) return boxes(s, latest(s));
    if (!s.clean) {
      s.field = `${latest(s).slice(0, 3)} ${latest(s).slice(3, 5)}`;
      s.note = '';
      return fail(s, 'cut', 'The space counts, and the last digit is cut off');
    }
    enter(s, latest(s));
  },
  resend(s) {
    if (s.codes.length > 1) return;
    s.codes.push(SECOND);
    s.field = '';
    s.note = 'A new code is on its way';
    say(s, 'They ask for a new code, and it arrives');
  },
  old(s) {
    if (s.codes.length < 2) return;
    say(s, 'They type the first code they see');
    enter(s, s.codes[0]);
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const fixes = { one: state.one, auto: state.auto, clean: state.clean, once: state.once, newest: state.newest };
  if (verb === 'restart') return start(fixes);
  const s = { ...state, codes: [...state.codes], sent: [...state.sent], wrong: [...state.wrong], log: [...state.log] };
  if (arg && verb in fixes) s[verb] = arg === 'on';
  else if (!s.signed) actions[verb]?.(s);
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ signed: s.signed, sends: s.sends, wrong: s.wrong });
