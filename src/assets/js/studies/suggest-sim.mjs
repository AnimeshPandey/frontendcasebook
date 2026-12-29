export const ROWS = {
  pe: ['Pesto', 'Pear tart', 'Pecan pie'],
  pea: ['Pear tart', 'Pear crumble', 'Pea soup'],
  peanut: ['Peanut noodles', 'Peanut brittle', 'Peanut sauce'],
  寿司: ['寿司ロール', '寿司ご飯', '寿司ボウル'],
};
export const FRESH = ['Peanut sauce', 'Peanut noodles', 'Peanut brittle'];

const start = (fixes) => ({ latest: false, pause: false, keep: false, compose: false, hold: false, ...fixes, q: 'pe', rows: ROWS.pe, queue: [], sent: 0, searched: '', opened: '', wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const can = (s) => ({
  type: s.q === 'pe',
  arrive: s.queue.length > 0,
  tap: s.rows === ROWS.peanut && !s.opened,
  compose: s.q !== '寿司' && !s.queue.length,
});

const actions = {
  type(s) {
    s.q = 'peanut';
    s.queue = s.pause ? ['pea', 'peanut'] : ['pea', 'pean', 'peanu', 'peanut'];
    s.sent += s.queue.length;
    say(s, 'They type pea, stop, then finish with nut');
    if (s.pause) say(s, 'Two requests, one at each stop', 'ok');
    else fail(s, 'chatty', 'A request goes for every letter after the second');
    if (s.keep) return say(s, 'The old list stays until a new one arrives', 'ok');
    s.rows = [];
    fail(s, 'blink', 'The list empties while they wait');
  },
  arrive(s) {
    say(s, 'The replies arrive, the oldest one last');
    s.queue = [];
    s.rows = s.latest ? ROWS.peanut : ROWS.pea;
    if (s.latest) return say(s, 'Only the answer for peanut is used', 'ok');
    fail(s, 'old', 'The box says peanut, and the list is the answer for pea');
  },
  tap(s) {
    say(s, 'They reach for Peanut noodles as a fresher order arrives');
    s.opened = s.hold ? 'Peanut noodles' : 'Peanut sauce';
    s.rows = FRESH;
    if (s.hold) return say(s, 'The list holds still, their recipe opens, then the order changes', 'ok');
    fail(s, 'moved', 'The rows move under their finger, and Peanut sauce opens');
  },
  compose(s) {
    say(s, 'They type 寿司 on a Japanese keyboard and press Enter to accept the characters');
    s.q = '寿司';
    s.opened = '';
    s.sent += 1;
    s.rows = ROWS.寿司;
    if (s.compose) return say(s, 'Enter only accepts the characters, and suggestions show', 'ok');
    s.searched = '寿司';
    s.rows = [];
    fail(s, 'early', 'The same Enter runs the search, before they meant to');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const fixes = { latest: state.latest, pause: state.pause, keep: state.keep, compose: state.compose, hold: state.hold };
  if (verb === 'restart') return start(fixes);
  const s = { ...state, queue: [...state.queue], wrong: [...state.wrong], log: [...state.log] };
  // The boxes cannot change while replies are on the way.
  if (arg && verb in fixes) s[verb] = s.queue.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) actions[verb](s);
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ top: s.rows[0] || '', sent: s.sent, opened: s.opened, searched: s.searched, wrong: s.wrong });
