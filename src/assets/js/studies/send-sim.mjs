const APP = ['server', 'honest', 'once', 'draft', 'offline'];

const DRAFT = 'Dear Mr Brandt, I accept the offer.';

const start = (kept) => ({ server: false, honest: false, once: false, draft: false, offline: false, ...kept, title: 'Write to Mr Brandt', screen: DRAFT, held: 'nothing', inbox: 'nothing', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const scene = (s, title, screen, held, inbox) => Object.assign(s, { title, screen, held, inbox });

const actions = {
  close(s) {
    say(s, 'Ilse presses Send, then closes the tab');
    if (s.server) {
      scene(s, 'Sending, Undo for 10 seconds', DRAFT, 'holds it, then sends', 'one copy, 10 seconds later');
      return say(s, 'The server had already taken the message, so a closed tab changes nothing', 'ok');
    }
    scene(s, s.offline ? 'Not sent yet' : 'Message sent', DRAFT, 'never heard of it', 'nothing');
    fail(s, 'lost', 'The tab was holding it. It closed, and the message never left');
  },
  late(s) {
    say(s, 'Ilse presses Undo as the last second runs out, after the message has gone');
    if (s.honest) {
      scene(s, 'Too late, it has been sent', DRAFT, 'sent', 'one copy');
      return say(s, 'Ilse knows it went and can follow it with a second message', 'ok');
    }
    scene(s, 'Sending cancelled', DRAFT, 'sent', 'one copy');
    fail(s, 'lied', 'The screen says cancelled, and Mr Brandt is reading it');
  },
  retry(s) {
    say(s, 'The connection drops after the server takes the message, so the app asks again');
    if (s.once) {
      scene(s, 'Message sent', DRAFT, 'one message, asked twice', 'one copy');
      return say(s, 'Both requests carry one id, so one message goes', 'ok');
    }
    scene(s, 'Message sent', DRAFT, 'two messages', 'two copies');
    fail(s, 'double', 'Mr Brandt receives the acceptance twice');
  },
  undo(s) {
    say(s, 'Ilse sees a typo and presses Undo in time');
    if (s.draft) {
      scene(s, 'Back to your draft', DRAFT, s.server ? 'cancelled' : 'nothing', 'nothing');
      return say(s, 'The words come back, ready to fix', 'ok');
    }
    scene(s, 'Write to Mr Brandt', 'Empty message', s.server ? 'cancelled' : 'nothing', 'nothing');
    fail(s, 'gone', 'The send stopped, and so did twenty minutes of writing');
  },
  offline(s) {
    say(s, 'Ilse presses Send with no connection');
    if (s.offline) {
      scene(s, 'Not sent yet, waiting for a connection', DRAFT, 'nothing yet', 'nothing');
      return say(s, 'The message waits on the laptop, and the screen says exactly that', 'ok');
    }
    scene(s, 'Message sent', DRAFT, 'nothing yet', 'nothing');
    fail(s, 'claimed', 'The screen says sent, and nothing has left the laptop');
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

export const summary = (s) => ({ title: s.title, screen: s.screen, held: s.held, inbox: s.inbox, wrong: s.wrong });
