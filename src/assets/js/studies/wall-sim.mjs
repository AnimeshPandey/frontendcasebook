const APP = ['sizes', 'shortest', 'tie', 'keep'];
const HEIGHTS = [100, 96, 70, 120, 60, 90, 80, 110, 64, 100];
const GAP = 10;

const start = (kept) => ({ sizes: false, shortest: false, tie: false, keep: false, ...kept, count: 0, loaded: false, columns: 2, scroll: 0, moved: [], done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export function place(s) {
  const heights = HEIGHTS.slice(0, s.count).map((h) => (s.loaded || s.sizes ? h : 20));
  const share = heights.reduce((sum, h) => sum + h + GAP, 0) / s.columns;
  const bottoms = Array(s.columns).fill(0);
  let column = 0;
  return heights.map((height) => {
    if (s.shortest) {
      const low = Math.min(...bottoms);
      column = bottoms.findIndex((b) => b - low <= (s.tie ? 12 : 0));
    } else if (bottoms[column] + height / 2 > share && column < s.columns - 1) column += 1;
    const top = bottoms[column];
    bottoms[column] = top + height + GAP;
    return { column, top, height };
  });
}

export const can = (s) => ({
  open: s.count === 0,
  arrive: s.count > 0 && !s.loaded,
  tab: s.loaded && !s.done.includes('tab'),
  more: s.loaded && !s.done.includes('more'),
  turn: s.loaded && !s.done.includes('turn'),
});

const actions = {
  open(s) {
    s.count = 6;
    say(s, s.sizes ? 'The board opens with a space the right size for every picture' : 'The board opens as thin strips, waiting for pictures');
  },
  arrive(s) {
    s.loaded = true;
    if (s.sizes) return say(s, 'The pictures fill their spaces, and nothing moves', 'ok');
    fail(s, 'jump', 'The pictures arrive and push the pins down under Selin\u2019s thumb');
  },
  tab(s) {
    const spots = place(s);
    say(s, 'Selin presses Tab through the pins in order');
    const pairs = spots.slice(1).map((b, i) => [spots[i], b]);
    if (pairs.some(([a, b]) => b.top < a.top - 40)) return fail(s, 'order', 'Tab runs down one column, then jumps back to the top');
    if (pairs.some(([a, b]) => b.column < a.column && Math.abs(b.top - a.top) <= 12)) return fail(s, 'zigzag', 'Two pins that look level are read right to left');
    say(s, 'Tab moves steadily down the board', 'ok');
  },
  more(s) {
    const before = place(s);
    s.count = 10;
    const after = place(s);
    say(s, 'Four more pins arrive');
    s.moved = before.flatMap((b, i) => (b.column === after[i].column && b.top === after[i].top ? [] : [i]));
    if (!s.moved.length) return say(s, 'They go below. Nothing they had seen moved', 'ok');
    s.scroll = after[s.moved[0]].top;
    fail(s, 'shuffle', 'Pins they had already seen changed columns');
  },
  turn(s) {
    const y = place(s)[4].top;
    s.columns = 3;
    const now = place(s)[4].top;
    say(s, 'Selin scrolls to pin 5, turns the phone and gets three columns');
    s.scroll = s.keep ? now : y;
    if (Math.abs(now - s.scroll) > 30) return fail(s, 'lost', 'Pin 5 is no longer at the top of the screen');
    say(s, 'Pin 5 is still at the top', 'ok');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries(APP.map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before the board opens.
  if (arg && verb in kept) s[verb] = s.count === 0 ? arg === 'on' : s[verb];
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ count: s.count, columns: s.columns, wrong: s.wrong });
