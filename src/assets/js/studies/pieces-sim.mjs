const APP = ['shell', 'form', 'space', 'retry', 'code'];

const start = (kept) => ({ shell: false, form: false, space: false, retry: false, code: false, ...kept, status: 'Loading the page', sent: 'nothing yet', answer: 'not sent', script: 'loading', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const show = (s, status, sent, answer = '200', script = 'loading') => Object.assign(s, { status, sent, answer, script });

const actions = {
  slow(s) {
    say(s, 'The reviews take four seconds to come out of the database');
    if (s.shell) {
      show(s, 'Kettle, £34. Reviews loading', 'the page, without reviews');
      return say(s, 'The server sends what it has, and the reviews follow', 'ok');
    }
    show(s, 'Blank screen', 'nothing yet', 'not sent');
    fail(s, 'blank', 'Wren looks at a blank screen for four seconds, waiting for reviews');
  },
  early(s) {
    say(s, 'Wren taps Add to basket before the script has arrived');
    if (s.form) {
      show(s, 'Added to your basket', 'a new page');
      return say(s, 'The button is a real form, so the browser sends it on its own', 'ok');
    }
    show(s, 'Kettle, £34', 'the page, without its script');
    fail(s, 'dead', 'The button is there, and tapping it does nothing');
  },
  jump(s) {
    say(s, 'An offer banner arrives above the button as Wren reaches for it');
    if (s.space) {
      show(s, 'Offer shown, button where it was', 'everything', '200', 'ready');
      return say(s, 'The banner had its space kept from the first piece', 'ok');
    }
    show(s, 'Signed up for the newsletter', 'everything', '200', 'ready');
    fail(s, 'moved', 'The button moved down, and Wren tapped what took its place');
  },
  broken(s) {
    say(s, 'The reviews service fails while the page is being sent');
    if (s.retry) {
      show(s, 'Reviews did not load. Try again', 'everything', '200', 'ready');
      return say(s, 'The rest of the page works, and the gap says what happened', 'ok');
    }
    show(s, 'Reviews loading', 'the page, without reviews', '200', 'ready');
    fail(s, 'spin', 'The reviews spin for as long as the page is open');
  },
  gone(s) {
    say(s, 'Wren opens a kettle that is no longer sold');
    if (s.code) {
      show(s, 'Not found', 'a short page', '404');
      return say(s, 'The server looked for the kettle before it sent anything', 'ok');
    }
    show(s, 'Not found', 'the frame, then the bad news', '200');
    fail(s, 'soft', 'The page says not found, and the response says everything is fine');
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

export const summary = (s) => ({ status: s.status, sent: s.sent, answer: s.answer, script: s.script, wrong: s.wrong });
