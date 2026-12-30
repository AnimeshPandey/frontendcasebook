const APP = ['other', 'calm', 'abort', 'tell', 'fresh'];

const start = (kept) => ({ other: false, calm: false, abort: false, tell: false, fresh: false, ...kept, status: 'Sign in', passkey: 'saved here', request: 'waiting for autofill', challenge: 'from page load', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const show = (s, status, passkey = 'saved here', request = 'none', challenge = 'unsigned') => Object.assign(s, { status, passkey, request, challenge });

const actions = {
  newphone(s) {
    say(s, 'Nadia opens Brightlea on a new phone that has no passkey for it');
    if (s.other) {
      show(s, 'Use a passkey on another device, or get a sign in link', 'on another device');
      return say(s, 'The page offers two other ways in', 'ok');
    }
    show(s, 'Passkey is the only way shown', 'not on this phone');
    fail(s, 'deadend', 'The phone has no passkey to offer, and the page has nothing else');
  },
  close(s) {
    say(s, 'Nadia taps the button, then closes the passkey prompt');
    if (s.calm) {
      show(s, 'Sign in', 'saved here', 'waiting for autofill', 'fresh');
      return say(s, 'The page stays as it was, and autofill is waiting again', 'ok');
    }
    show(s, 'Sign in failed. Check your details');
    fail(s, 'blame', 'She changed her mind, and the page says she got it wrong');
  },
  tap(s) {
    say(s, 'A quiet request is waiting for autofill, and Nadia taps the button');
    if (s.abort) {
      show(s, 'Choose a passkey', 'saved here', 'asking now', 'fresh');
      return say(s, 'The page cancels the waiting request, then asks', 'ok');
    }
    show(s, 'Sign in', 'saved here', 'waiting for autofill', 'from page load');
    fail(s, 'stuck', 'The second request is refused, and the button seems to do nothing');
  },
  removed(s) {
    say(s, 'Nadia picks a passkey she deleted from her account last week');
    if (s.tell) {
      show(s, 'That passkey was removed. Use another way', 'reported unknown', 'none', 'used');
      return say(s, 'The page tells the password manager that the site no longer knows it', 'ok');
    }
    show(s, 'Sign in failed', 'saved here', 'none', 'used');
    fail(s, 'loop', 'The dead passkey will be offered again next time, and fail again');
  },
  stale(s) {
    say(s, 'Nadia leaves the page open over lunch, then picks her passkey');
    if (s.fresh) {
      show(s, 'That took a while. Choose your passkey again', 'saved here', 'waiting for autofill', 'fresh');
      return say(s, 'The page fetched a new challenge and started the quiet request again', 'ok');
    }
    show(s, 'Sign in failed', 'saved here', 'none', 'refused as old');
    fail(s, 'old', 'The server refuses the old challenge, and the page only says failed');
  },
};

export const can = (s) => Object.fromEntries(Object.keys(actions).map((a) => [a, !s.done.includes(a)]));

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries(APP.map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before the first press.
  if (arg && APP.includes(verb)) s[verb] = s.done.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ status: s.status, passkey: s.passkey, request: s.request, challenge: s.challenge, wrong: s.wrong });
