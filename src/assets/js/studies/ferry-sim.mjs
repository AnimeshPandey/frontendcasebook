const APP = ['resume', 'trust', 'save', 'renew', 'match'];

const start = (kept) => ({ resume: false, trust: false, save: false, renew: false, match: false, ...kept, status: 'Sending, 90%', done_: 90, server: '1.8 GB', next: '1.8 GB', session: 'open', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const show = (s, status, done_, server, next, session = 'open') => Object.assign(s, { status, done_, server, next, session });

const actions = {
  drop(s) {
    say(s, 'The wifi drops with 1.8 GB of a 2 GB video sent');
    if (s.resume) {
      show(s, 'Sending, 90%', 90, '1.8 GB', '1.8 GB');
      return say(s, 'The page asks the server what it has, and sends the rest', 'ok');
    }
    show(s, 'Sending, 0%', 0, 'a second copy', 'the start', 'new');
    fail(s, 'again', '1.8 GB is sent again from the start');
  },
  short(s) {
    say(s, 'A piece is cut off, and the server keeps only half of it');
    if (s.trust) {
      show(s, 'Sending, 90%', 90, '1.8 GB', '1.8 GB');
      return say(s, 'The next piece starts where the server says it stopped', 'ok');
    }
    show(s, 'Sent', 100, '1.8 GB, unfinished', 'nothing');
    fail(s, 'short', 'The page counts what it sent and says done, while the server waits for the rest');
  },
  reload(s) {
    say(s, 'Omar closes the laptop, and the tab is gone by morning');
    if (s.save) {
      show(s, 'Choose the same video to carry on', 90, '1.8 GB', 'ask the server');
      return say(s, 'The page kept the upload address, so the upload can still be found', 'ok');
    }
    show(s, 'Choose a video', 0, '1.8 GB, forgotten', 'the start', 'lost');
    fail(s, 'lost', 'The upload address went with the tab, so it starts over');
  },
  week(s) {
    say(s, 'Omar comes back after a week, and the upload has expired');
    if (s.renew) {
      show(s, 'That upload expired. Sending again', 0, 'nothing', 'the start', 'new');
      return say(s, 'The page starts a new upload and says why', 'ok');
    }
    show(s, 'Retrying…', 90, 'nothing', '1.8 GB', 'expired');
    fail(s, 'retry', 'The page retries an upload the server no longer has');
  },
  edit(s) {
    say(s, 'Omar brightens the video, saves it under the same name, and picks it again');
    if (s.match) {
      show(s, 'This is a different video. Sending it from the start', 0, 'nothing', 'the start', 'new');
      return say(s, 'The page compared size and date before carrying on', 'ok');
    }
    show(s, 'Sent', 100, 'two videos joined', 'nothing', 'closed');
    fail(s, 'mixed', 'The end of the new video is added to the start of the old one');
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

export const summary = (s) => ({ status: s.status, server: s.server, next: s.next, session: s.session, wrong: s.wrong });
