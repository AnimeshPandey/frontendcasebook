export const load = (code) => new Function(`${code}\nreturn createEditor;`)();

const START = ['Buy sunscreen', 'Book the ferry', 'Call home'];
const is = (editor, lines, line, at) => {
  const s = editor.state();
  return JSON.stringify([s.lines, s.caret]) === JSON.stringify([lines, [line, at]]);
};

function open(create, line, at, lines = START) {
  const editor = create([...lines]);
  editor.setCaret(line, at);
  return editor;
}
const press = (editor, key, more = {}) => editor.keydown({ key, isComposing: false, keyCode: key === 'Enter' ? 13 : 8, preventDefault() {}, ...more });

const check = (name, body) => ({
  name,
  passes(create) {
    try {
      return !!body((...args) => open(create, ...args));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Enter splits at the cursor and takes the cursor to the new line', (start) => {
    const a = start(1, 8);
    press(a, 'Enter');
    const b = start(2, 9);
    press(b, 'Enter');
    const c = start(1, 0);
    press(c, 'Enter');
    return is(a, ['Buy sunscreen', 'Book the', ' ferry', 'Call home'], 2, 0) && is(b, [...START, ''], 3, 0) && is(c, ['Buy sunscreen', '', 'Book the ferry', 'Call home'], 2, 0);
  }),
  check('Backspace deletes a letter, or joins lines with the cursor at the join', (start) => {
    const a = start(1, 4);
    press(a, 'Backspace');
    const b = start(1, 0);
    press(b, 'Backspace');
    const c = start(0, 0);
    press(c, 'Backspace');
    const d = start(2, 0);
    press(d, 'Backspace');
    const e = start(1, 1);
    press(e, 'Backspace');
    return (
      is(a, ['Buy sunscreen', 'Boo the ferry', 'Call home'], 1, 3) &&
      is(b, ['Buy sunscreenBook the ferry', 'Call home'], 0, 13) &&
      is(c, START, 0, 0) &&
      is(d, ['Buy sunscreen', 'Book the ferryCall home'], 1, 14) &&
      is(e, ['Buy sunscreen', 'ook the ferry', 'Call home'], 1, 0)
    );
  }),
  check('Keys used to pick a word while composing change nothing', (start) => {
    const a = start(1, 4);
    press(a, 'Enter', { isComposing: true, keyCode: 229 });
    press(a, 'Enter', { isComposing: true, keyCode: 13 });
    const entered = is(a, START, 1, 4);
    press(a, 'Enter', { isComposing: false, keyCode: 229 });
    press(a, 'Backspace', { isComposing: true, keyCode: 229 });
    press(a, 'Backspace', { isComposing: true, keyCode: 8 });
    const same = entered && is(a, START, 1, 4);
    press(a, 'Enter');
    return same && is(a, ['Buy sunscreen', 'Book', ' the ferry', 'Call home'], 2, 0);
  }),
  check('Pasted lines become lines, and the cursor follows the paste', (start) => {
    const a = start(1, 5);
    a.paste('a tent\r\nPack it\nBuy ');
    const b = start(2, 4);
    b.paste(' them at');
    const c = start(2, 0);
    c.paste('x\ry');
    return (
      is(a, ['Buy sunscreen', 'Book a tent', 'Pack it', 'Buy the ferry', 'Call home'], 3, 4) &&
      is(b, ['Buy sunscreen', 'Book the ferry', 'Call them at home'], 2, 12) &&
      is(c, ['Buy sunscreen', 'Book the ferry', 'x', 'yCall home'], 3, 1)
    );
  }),
  check('One undo takes back one whole change, cursor and all', (start) => {
    const a = start(1, 4);
    a.undo();
    const untouched = is(a, START, 1, 4);
    a.paste('X\nY');
    press(a, 'Enter');
    a.undo();
    const once = is(a, ['Buy sunscreen', 'BookX', 'Y the ferry', 'Call home'], 2, 1);
    a.undo();
    const b = start(0, 0);
    press(b, 'Backspace');
    b.paste('');
    b.setCaret(1, 0);
    press(b, 'Backspace');
    b.undo();
    b.undo();
    b.undo();
    const c = start(1, 4);
    press(c, 'Backspace');
    c.undo();
    const letter = is(c, START, 1, 4);
    c.paste('a');
    c.paste('b');
    c.paste('c');
    c.undo();
    c.undo();
    c.undo();
    return untouched && once && is(a, START, 1, 4) && is(b, START, 1, 0) && letter && is(c, START, 1, 4);
  }),
  check('A line moves without dragging, and the cursor stays with its line', (start) => {
    const a = start(2, 4);
    a.move(2, -2);
    const own = is(a, ['Call home', 'Buy sunscreen', 'Book the ferry'], 0, 4);
    a.move(2, -1);
    const other = is(a, ['Call home', 'Book the ferry', 'Buy sunscreen'], 0, 4);
    a.move(0, -1);
    a.move(2, 1);
    a.undo();
    const b = start(1, 2);
    b.move(0, 2);
    const c = start(0, 4);
    c.move(2, -2);
    const past = is(c, ['Call home', 'Buy sunscreen', 'Book the ferry'], 1, 4);
    const d = start(1, 4);
    d.paste('Z');
    d.move(1, 0);
    d.move(5, -3);
    d.undo();
    return own && other && is(a, ['Call home', 'Buy sunscreen', 'Book the ferry'], 0, 4) && is(b, ['Book the ferry', 'Call home', 'Buy sunscreen'], 0, 2) && past && is(d, START, 1, 4);
  }),
];
