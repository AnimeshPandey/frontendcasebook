const APP = ['resume', 'room', 'check', 'renew', 'whole'];

const start = (kept) => ({ resume: false, room: false, check: false, renew: false, whole: false, ...kept, status: 'Downloading, 90%', done_: 90, onPhone: '900 MB', next: '900 MB', licence: 'in 2 days', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const show = (s, status, done_, onPhone, next, licence = 'in 2 days') => Object.assign(s, { status, done_, onPhone, next, licence });

const actions = {
  drop(s) {
    say(s, 'The connection drops with 900 MB of 1 GB on the phone');
    if (s.resume) {
      show(s, 'Downloading, 90%', 90, '900 MB', '900 MB');
      return say(s, 'The app asks for the rest, starting at 900 MB', 'ok');
    }
    show(s, 'Downloading, 0%', 0, 'nothing', 'the start');
    fail(s, 'again', '900 MB is thrown away and fetched again from the start');
  },
  full(s) {
    say(s, 'Tariq taps Download with 300 MB free, for a 1 GB episode');
    if (s.room) {
      show(s, 'Not enough room. Free 700 MB', 0, 'nothing', 'nothing yet');
      return say(s, 'He hears it before leaving home, while he can still delete something', 'ok');
    }
    show(s, 'Downloading, 30%', 30, '300 MB', '300 MB');
    fail(s, 'stuck', 'The phone refuses the next write, and the bar sits at 30% with no word');
  },
  weeks(s) {
    say(s, 'Weeks pass without opening Hillcast, and the browser clears its files');
    if (s.check) {
      show(s, 'Removed from this phone. Download again', 0, 'nothing', 'the start', 'cleared too');
      return say(s, 'The app looked for the file before claiming to have it', 'ok');
    }
    show(s, 'Downloaded', 100, 'nothing', 'nothing', 'cleared too');
    fail(s, 'ghost', 'The list says Downloaded, and there is no file');
  },
  flight(s) {
    say(s, 'Tariq’s licence for the episode ends before his flight');
    if (s.renew) {
      show(s, 'Ready, licence renewed', 100, '1 GB', 'nothing', 'in 30 days');
      return say(s, 'The app renewed it at the gate, while there was still a connection', 'ok');
    }
    show(s, 'Downloaded', 100, '1 GB', 'nothing', 'ended');
    fail(s, 'locked', 'It says Downloaded and will not play in the air');
  },
  closed(s) {
    say(s, 'The app is closed halfway through saving');
    if (s.whole) {
      show(s, 'Paused at 50%', 50, '500 MB', '500 MB');
      return say(s, 'Only a file with every piece is called downloaded', 'ok');
    }
    show(s, 'Downloaded', 100, '500 MB', 'nothing');
    fail(s, 'half', 'Half an episode is marked Downloaded and stops in the middle');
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

export const summary = (s) => ({ status: s.status, onPhone: s.onPhone, next: s.next, licence: s.licence, wrong: s.wrong });
