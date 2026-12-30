const APP = ['keep', 'max', 'tell', 'show', 'clear'];

const item = (name, qty, price, note = '') => ({ name, qty, price, note });

const start = (kept) => ({ keep: false, max: false, tell: false, show: false, clear: false, ...kept, who: 'Guest', lines: [], guest: '', account: '', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

// Each thing to try has its own two carts.
const scene = (s, who, guest, account, lines) => Object.assign(s, { who, guest, account, lines });

const actions = {
  signin(s) {
    scene(s, 'Tobi', 'a kettle', 'tea', [item('Tea', 1, 4)]);
    say(s, 'Tobi puts a kettle in the cart as a guest, then signs in');
    if (s.keep) {
      s.lines.push(item('Kettle', 1, 20));
      return say(s, 'Both carts come together: the tea and the kettle', 'ok');
    }
    fail(s, 'lost', 'The saved cart replaces the new one, and the kettle is gone');
  },
  same(s) {
    scene(s, 'Tobi', '1 rice', '1 rice', [item('Rice', 1, 6)]);
    say(s, 'One bag of rice is in each cart. The sign-in reply is lost, so it runs twice');
    if (s.max) return say(s, 'The higher quantity wins: one bag, both times', 'ok');
    s.lines = [item('Rice', 3, 6)];
    fail(s, 'summed', 'The quantities are added twice: three bags');
  },
  price(s) {
    scene(s, 'Tobi', 'a kettle at £20', 'nothing', [item('Kettle', 1, 24)]);
    say(s, 'The kettle was £20 when Tobi added it. Today it is £24');
    if (s.tell) {
      s.lines = [item('Kettle', 1, 24, 'was £20')];
      return say(s, 'The cart shows the new price and the old one', 'ok');
    }
    fail(s, 'surprise', 'The price changes and nothing says so');
  },
  sold(s) {
    scene(s, 'Tobi', 'a kettle', 'tea', [item('Tea', 1, 4)]);
    say(s, 'The last kettle sells before Tobi signs in');
    if (s.show) {
      s.lines.push(item('Kettle', 0, 20, 'sold out'));
      return say(s, 'The kettle stays in view, marked sold out and not counted', 'ok');
    }
    fail(s, 'vanished', 'The kettle disappears without a word');
  },
  leave(s) {
    scene(s, 'Sam', s.clear ? 'nothing' : 'what Tobi left', 'Sam has none yet', []);
    say(s, 'Tobi signs out on a shared computer. Sam opens the shop');
    if (s.clear) return say(s, 'Sam finds an empty cart', 'ok');
    s.lines = [item('Kettle', 1, 20), item('Tea', 1, 4)];
    fail(s, 'seen', 'Sam is looking at what Tobi was buying');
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

export const total = (s) => s.lines.reduce((sum, l) => sum + l.qty * l.price, 0);

export const summary = (s) => ({ cart: s.lines.map((l) => `${l.qty} × ${l.name}${l.note ? `, ${l.note}` : ''}`), total: total(s), wrong: s.wrong });
