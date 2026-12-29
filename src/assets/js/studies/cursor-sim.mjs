export const LAYOUTS = ['A', 'B', 'C', 'D'];

const fresh = (keep = {}) => ({
  steady: false, last: false, glide: false, board: false, ...keep,
  scrolled: false, phase: 'idle', at: 0, log: [],
});

export const motion = (s) => (s.steady ? (s.glide ? 'glides' : 'jumps') : 'late');

// Ben's position on the board: which layout, counted from 0.
function received(s) {
  if (!s.steady) return s.phase === 'settled' ? 2 : 0;
  return s.last ? 2 : 1;
}

export const shownAt = (s) => (s.phase === 'idle' ? null : LAYOUTS[received(s) + (s.scrolled && !s.board ? 1 : 0)]);

export const summary = (s) => ({ points: shownAt(s), motion: s.phase === 'idle' ? null : motion(s) });

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function report(s) {
  const shown = shownAt(s);
  say(s, `On Ines's screen his pointer is on layout ${shown}`, shown === 'C' ? 'ok' : 'bad');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'restart') {
    const { steady, last, glide, board } = state;
    return fresh({ steady, last, glide, board });
  }
  const s = { ...state, log: [...state.log] };
  if (arg) Object.assign(s, { [verb]: arg === 'on', phase: 'idle' });
  else if (verb === 'scroll' && !s.scrolled) {
    s.scrolled = true;
    say(s, 'Ines scrolled one layout to the right');
    if (s.phase !== 'idle') report(s);
  } else if (verb === 'point') {
    s.phase = 'pointed';
    say(s, 'Ben moved to layout C and said "this one"');
    report(s);
  } else if (verb === 'wait' && s.phase === 'pointed') {
    s.phase = 'settled';
    say(s, 'A second passed');
    report(s);
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
