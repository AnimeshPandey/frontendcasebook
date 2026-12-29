const APP = ['wake', 'ask', 'order', 'tell'];
const BANK = ['framed', 'post'];

const start = (kept) => ({ wake: false, ask: false, order: false, tell: false, framed: false, post: false, ...kept, screen: 'basket', wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const can = (s) => ({
  pay: s.screen === 'basket',
  approve: s.screen === 'bank',
  cancel: s.screen === 'bank',
  back: s.screen === 'bank' && !s.framed,
});

function home(s, approved) {
  say(s, approved ? 'Kofi approves at the bank, and is sent home' : 'Kofi cancels at the bank, and is sent home');
  if (s.framed) {
    if (!s.tell) {
      s.screen = 'nested';
      return fail(s, 'nested', 'Cobble loads inside the bank box, and the page around it keeps waiting');
    }
    say(s, 'The little page inside tells the page around it, and the box closes', 'ok');
  } else if (s.post && !s.order) {
    s.screen = 'signin';
    return fail(s, 'lost', 'The post arrives without the session cookie, so Cobble asks Kofi to sign in');
  }
  if (!s.ask) {
    s.screen = 'thanks';
    if (!approved) return fail(s, 'thanked', 'Cobble says thank you for a payment that was cancelled');
    return say(s, 'Cobble says thank you without checking');
  }
  s.screen = approved ? 'paid' : 'retry';
  say(s, approved ? 'The server says the payment succeeded' : 'The server says no money moved, so Cobble offers another way', 'ok');
}

const actions = {
  pay(s) {
    s.screen = 'bank';
    say(s, s.framed ? 'The bank opens in a box on the page' : 'Cobble sends Kofi to the bank\u2019s own page');
  },
  approve: (s) => home(s, true),
  cancel: (s) => home(s, false),
  back(s) {
    say(s, 'Kofi presses Back at the bank');
    if (s.wake) {
      s.screen = 'basket';
      return say(s, 'Cobble notices it was restored, checks the payment and frees the button', 'ok');
    }
    s.screen = 'waiting';
    fail(s, 'frozen', 'The page returns from memory exactly as they left it, still waiting');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries([...APP, ...BANK].map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, wrong: [...state.wrong], log: [...state.log] };
  // Both sets of boxes are chosen before paying.
  if (arg && verb in kept) s[verb] = s.log.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) actions[verb](s);
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ screen: s.screen, wrong: s.wrong });
