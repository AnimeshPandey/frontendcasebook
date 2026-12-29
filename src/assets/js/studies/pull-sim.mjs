export const NOTICES = [
  'Pier 2 closed for repairs',
  'Bikes ride free on Sundays',
  'Lost: a green scarf on the 8:10',
  'Ferry 4 leaves from Pier 1 today',
  'Ticket desk opens at 7',
  'Dogs welcome on the lower deck',
  'New timetable from Monday',
];
const NEW = ['17:40 ferry cancelled', 'Fog: expect delays'];
const READING = 3;
const DRAFT = 'Can I bring a bike?';

const start = (fixes) => ({ arm: false, contain: false, keep: false, recover: false, button: false, ...fixes, items: NOTICES, top: 0, draft: DRAFT, busy: false, spinner: false, asked: 0, last: null, note: '', wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const atTop = (s) => s.top === 0;

function ask(s) {
  s.note = '';
  if (s.busy) return say(s, 'Already asking, so nothing new is sent');
  s.busy = s.spinner = true;
  s.asked += 1;
  s.last = 'way';
  say(s, 'The app asks for new notices');
}

const actions = {
  read(s) {
    s.top = s.items.indexOf(NOTICES[READING]);
    say(s, 'They scroll down and read about Ferry 4');
  },
  back(s) {
    if (atTop(s)) return;
    s.top = 0;
    if (s.arm || s.busy) return say(s, 'They swipe back to the top. Nothing reloads', 'ok');
    fail(s, 'mid', 'A swipe back to the top counts as a pull, and the list reloads');
    ask(s);
  },
  pull(s) {
    if (!atTop(s)) return;
    if (s.contain) return ask(s);
    s.draft = '';
    if (s.busy) s.last = 'lost';
    s.busy = s.spinner = false;
    s.note = '';
    fail(s, 'page', 'The browser reloads the whole page, and their question is gone');
  },
  arrive(s) {
    if (!s.busy) return;
    s.busy = s.spinner = false;
    s.last = 'arrived';
    const before = s.items.length;
    s.items = [...NEW.filter((n) => !s.items.includes(n)), ...s.items];
    const added = s.items.length - before;
    if (!added) return say(s, 'Nothing new', 'ok');
    s.note = `${added} new notices`;
    if (atTop(s)) return say(s, 'The new notices show at the top', 'ok');
    if (!s.keep) return fail(s, 'moved', 'The notices arrive above, and the line they were reading moves away');
    s.top += added;
    say(s, 'The notices arrive above, and they keep their place', 'ok');
  },
  drop(s) {
    if (!s.busy) return;
    s.busy = false;
    s.last = 'failed';
    if (!s.recover) return fail(s, 'stuck', 'The request fails, and the spinner never stops');
    s.spinner = false;
    s.note = 'Could not refresh. Try again';
    say(s, 'The request fails. The old notices stay', 'ok');
  },
  tap(s) {
    if (!s.button) return fail(s, 'nopull', 'They cannot drag, and there is nothing to press');
    say(s, 'They press Refresh', 'ok');
    ask(s);
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const fixes = { arm: state.arm, contain: state.contain, keep: state.keep, recover: state.recover, button: state.button };
  if (verb === 'restart') return start(fixes);
  const s = { ...state, wrong: [...state.wrong], log: [...state.log] };
  // The boxes cannot change while a request is on the way.
  if (arg && verb in fixes) s[verb] = s.busy ? s[verb] : arg === 'on';
  else actions[verb]?.(s);
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ asked: s.asked, reply: s.draft !== '', spinner: s.spinner, wrong: s.wrong });
