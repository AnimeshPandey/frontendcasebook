export const FILMS = [
  { name: 'The Long Tide', stock: 'a lighthouse', noor: 'two friends', ravi: 'a storm', newer: 'a boat at dawn' },
  { name: 'Half a Map', stock: 'a suitcase', noor: 'a drawn map', ravi: 'a locked door', newer: 'a compass' },
];
export const STOCK_ALT = ['Picture of a lighthouse', 'Picture of a suitcase'];

const start = (fixes) => ({ private: false, size: false, keep: false, spare: false, name: false, saved: false, ...fixes, open: false, picks: 'none', loaded: false, down: false, newer: false, heard: '', wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const pictures = (s) => FILMS.map((f) => (s.picks === 'none' ? '' : f[s.picks]));

export const alts = (s) => FILMS.map((f, i) => (s.name ? f.name : STOCK_ALT[i]));

export const can = (s) => ({
  down: !s.open && !s.down,
  open: !s.open,
  load: s.open && !s.loaded && s.picks !== 'none',
  better: s.loaded && !s.newer && !s.down,
  read: s.loaded,
});

const actions = {
  down(s) {
    s.down = true;
    say(s, 'The service that picks pictures stops answering');
  },
  open(s) {
    s.open = true;
    say(s, 'Noor opens Kestrel. Ravi, who shares the flat, opened it a minute ago');
    if (!s.private) {
      s.picks = 'ravi';
      return fail(s, 'shared', 'A shared cache answers with the list it made for Ravi');
    }
    if (!s.down && s.saved) {
      s.picks = 'newer';
      s.newer = true;
      return say(s, 'The list is made for Noor, with the picks saved last visit', 'ok');
    }
    if (!s.down) {
      s.picks = 'noor';
      return say(s, 'The list is made for Noor', 'ok');
    }
    if (s.spare) {
      s.picks = 'stock';
      return say(s, 'The list comes back with the stock pictures', 'ok');
    }
    fail(s, 'blank', 'No picks, so the row has no pictures at all');
  },
  load(s) {
    s.loaded = true;
    if (s.size) return say(s, 'The pictures arrive in the space kept for them', 'ok');
    fail(s, 'shift', 'The pictures arrive and push Play down');
  },
  better(s) {
    s.newer = true;
    say(s, 'A newer pick arrives');
    if (s.keep) {
      s.saved = true;
      return say(s, 'It is saved for the next visit', 'ok');
    }
    s.picks = 'newer';
    fail(s, 'swap', 'Both pictures change while Noor is looking');
  },
  read(s) {
    s.heard = alts(s).join(', ');
    say(s, `The screen reader says: ${s.heard}`);
    if (s.name) return say(s, 'Those are the films Noor can open', 'ok');
    if (s.picks !== 'stock') fail(s, 'alt', 'The words describe pictures that are not on the screen');
    else fail(s, 'alt', 'The words describe the pictures and never name the films');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const fixes = { private: state.private, size: state.size, keep: state.keep, spare: state.spare, name: state.name };
  if (verb === 'restart') return start({ ...fixes, saved: state.saved });
  const s = { ...state, wrong: [...state.wrong], log: [...state.log] };
  // The app's boxes are chosen before opening it.
  if (arg && verb in fixes) s[verb] = s.open ? s[verb] : arg === 'on';
  else if (can(s)[verb]) actions[verb](s);
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ picks: s.picks, wrong: s.wrong });
