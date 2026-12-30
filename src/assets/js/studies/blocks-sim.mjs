const APP = ['follow', 'join', 'compose', 'perline', 'step', 'buttons'];
const START = ['Buy sunscreen and a hat', 'Book the ferry'];
const PASTED = ['Passport', 'Charger', 'Socks'];

const start = (kept) => ({
  follow: false,
  join: false,
  compose: false,
  perline: false,
  step: false,
  buttons: false,
  ...kept,
  lines: [...START],
  caret: [0, 14],
  past: [],
  done: [],
  wrong: [],
  log: [],
});

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};
const save = (s, by) => s.past.push({ lines: [...s.lines], caret: [...s.caret], by });
const end = (s, line) => [line, s.lines[line].length];

export const can = (s) => ({
  enter: !s.done.includes('enter'),
  back: !s.done.includes('back') && s.lines.length > 1,
  compose: !s.done.includes('compose'),
  paste: !s.done.includes('paste'),
  undo: !s.done.includes('undo') && s.past.length > 0,
  move: !s.done.includes('move') && s.lines.length > 1,
});

const actions = {
  enter(s) {
    const at = Math.min(14, s.lines[0].length);
    s.caret = [0, at];
    save(s, 'enter');
    s.lines.splice(0, 1, s.lines[0].slice(0, at), s.lines[0].slice(at));
    say(s, 'Anh presses Enter in the middle of line 1');
    s.caret = s.follow ? [1, 0] : [0, 0];
    if (!s.follow) return fail(s, 'follow', 'The cursor jumps to the top of the note');
    say(s, 'The cursor goes to the start of the new line', 'ok');
  },
  back(s) {
    s.caret = [1, 0];
    save(s, 'back');
    const seam = s.lines[0].length;
    s.lines.splice(0, 2, s.lines[0] + s.lines[1]);
    say(s, 'Anh presses Backspace at the start of line 2');
    s.caret = s.join ? [0, seam] : end(s, 0);
    if (s.caret[1] !== seam) return fail(s, 'join', 'The cursor lands at the far end, not where the lines met');
    say(s, 'The cursor waits where the two lines met', 'ok');
  },
  compose(s) {
    const last = s.lines.length - 1;
    s.caret = end(s, last);
    save(s, 'compose');
    s.lines[last] += ' \u8239';
    s.caret = end(s, last);
    say(s, 'Anh types fune, boat in Japanese, and presses Enter to pick the word');
    if (s.compose) return say(s, 'The word is picked, and nothing else happens', 'ok');
    s.lines.push('');
    s.caret = [last + 1, 0];
    fail(s, 'compose', 'Enter picked the word and also started a new line');
  },
  paste(s) {
    save(s, 'paste');
    s.lines.push(...(s.perline ? PASTED : [PASTED.join(' ')]));
    s.caret = end(s, s.lines.length - 1);
    say(s, 'Anh pastes a list of three things on a new line');
    if (!s.perline) return fail(s, 'paste', 'Three lines land as one');
    say(s, 'Each one gets its own line', 'ok');
  },
  undo(s) {
    say(s, 'Anh presses Undo once');
    const before = s.past.pop();
    // One key or one click is already one step.
    if (s.step || ['enter', 'back', 'move'].includes(before.by)) {
      s.lines = [...before.lines];
      s.caret = [...before.caret];
      return say(s, 'The whole last change is gone, and the cursor is back', 'ok');
    }
    const [line, at] = s.caret;
    if (s.lines[line]) {
      s.lines[line] = s.lines[line].slice(0, -1);
      s.caret = [line, Math.min(at, s.lines[line].length)];
    } else if (line > 0) {
      s.lines.splice(line, 1);
      s.caret = end(s, line - 1);
    }
    fail(s, 'undo', 'One Undo takes back only one keystroke');
  },
  move(s) {
    say(s, 'Anh, who cannot drag, tries to move the last line up');
    if (!s.buttons) return fail(s, 'drag', 'Dragging is the only way, so the line stays');
    save(s, 'move');
    const last = s.lines.length - 1;
    const [line, at] = s.caret;
    s.lines.splice(last - 1, 2, s.lines[last], s.lines[last - 1]);
    s.caret = [line === last ? last - 1 : line === last - 1 ? last : line, at];
    say(s, 'A Move up button does it, and the cursor stays with its line', 'ok');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries(APP.map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, lines: [...state.lines], caret: [...state.caret], past: [...state.past], done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before the first key.
  if (arg && APP.includes(verb)) s[verb] = s.done.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ lines: s.lines.length, caret: s.caret, wrong: s.wrong });
