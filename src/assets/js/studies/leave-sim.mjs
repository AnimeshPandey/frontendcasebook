const APP = ['keep', 'warn', 'undo', 'honest', 'list'];

const start = (kept) => ({ keep: false, warn: false, undo: false, honest: false, list: false, ...kept, title: 'Quillmoss Plus', rows: [['Plan', 'Plus, paid to 28 June'], ['Next charge', '28 June']], store: 'billing monthly', server: '214 journal entries', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

// Each thing to try starts from a paid account on 10 June.
const scene = (s, title, rows, store = 'billing monthly', server = '214 journal entries') => Object.assign(s, { title, rows, store, server });

// What a deletion screen may claim, given the boxes ticked.
const deleted = (s) => {
  if (s.undo) return { title: 'Closing on 17 June', entries: 'still here', after: 'erased after 17 June', server: '214 journal entries' };
  if (s.honest) return { title: 'Deletion requested', entries: 'being erased', after: 'being erased', server: '214 entries, queued' };
  return { title: 'Account deleted', entries: 'gone', after: 'erased', server: 'entries erased' };
};
const OWN = 'not used here';

const actions = {
  cancel(s) {
    say(s, 'On 10 June Meera cancels. It is paid to 28 June');
    if (s.keep) {
      scene(s, 'Plan cancelled', [['Plan', 'Plus until 28 June'], ['Next charge', 'none']], 'ends 28 June');
      return say(s, 'Plus stays until the 28th, and nothing more is charged', 'ok');
    }
    scene(s, 'Plan cancelled', [['Plan', 'Free'], ['Next charge', 'none']], 'ends 28 June');
    fail(s, 'cut', 'Eighteen paid days disappear at once');
  },
  remove(s) {
    say(s, 'Meera deletes the account. An app store bills the plan');
    if (s.warn) {
      scene(s, 'Cancel the plan first', [['Billed by', 'the app store'], ['Next charge', '28 June until cancelled there'], ['Or', 'delete anyway']]);
      return say(s, 'Quillmoss says deleting will not stop the store, links to it, and still lets Meera delete', 'ok');
    }
    const d = deleted(s);
    scene(s, d.title, [['Next charge', 'none shown']], 'still billing monthly', d.server);
    fail(s, 'billed', 'Nobody mentions the store, and it charges again on the 28th');
  },
  mistake(s) {
    say(s, 'This time Quillmoss bills the plan. Meera taps Delete while looking for Sign out, and confirms without reading');
    const d = deleted(s);
    if (s.undo) {
      scene(s, d.title, [['Your entries', d.entries], ['Changed your mind?', 'Undo until 17 June']], OWN, d.server);
      return say(s, 'Seven days to come back, and one button to do it', 'ok');
    }
    scene(s, d.title, [['Your entries', d.entries], ['Changed your mind?', 'no way back']], OWN, d.server);
    fail(s, 'gone', 'Two years of entries are gone for good');
  },
  status(s) {
    say(s, 'Meera checks right after asking. Erasing takes the server some days');
    const server = s.undo ? '214 journal entries' : '214 entries, queued';
    if (s.honest) {
      const d = deleted(s);
      scene(s, d.title, [['Your entries', d.entries], ['Done by', 'we will email you']], OWN, server);
      return say(s, 'The screen says it was asked for, not that it is done', 'ok');
    }
    scene(s, 'All deleted', [['Your entries', 'gone']], OWN, server);
    fail(s, 'early', 'The screen says deleted while the server still holds everything');
  },
  records(s) {
    say(s, 'The law in this story makes Quillmoss keep invoices');
    const d = deleted(s);
    const done = !s.undo && !s.honest;
    if (s.list) {
      scene(s, 'What stays', [['Invoices', 'kept 7 years, required by law'], ['Everything else', d.after]], OWN, done ? 'invoices only' : `${d.server}, invoices`);
      return say(s, 'Meera is told what stays, for how long and why', 'ok');
    }
    scene(s, done ? 'All deleted' : d.title, [['Kept', 'nothing mentioned']], OWN, done ? 'invoices, not mentioned' : `${d.server}, invoices not mentioned`);
    fail(s, 'hidden', 'Meera later finds an invoice with their name on it');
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

export const summary = (s) => ({ title: s.title, store: s.store, server: s.server, wrong: s.wrong });
