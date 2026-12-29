export const load = (code) => new Function(`${code}\nreturn createUndo;`)();

const add = (id, by) => ({ type: 'add', id, by });
const remove = (id, by) => ({ type: 'remove', id, by });

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      const u = create('me');
      const press = () => {
        const op = u.undo();
        if (!op) return null;
        u.saw(op);
        return op.by === 'me' ? `${op.type} ${op.id}` : 'not yours';
      };
      return !!body((...ops) => ops.forEach((op) => u.saw(op)), press);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('It undoes your change, not one that arrived after it', (saw, press) => {
    saw(add(1, 'me'), add(2, 'you'));
    return press() === 'remove 1';
  }),
  check('Pressing again goes further back through your own', (saw, press) => {
    saw(add(1, 'me'), add(2, 'me'), add(3, 'you'));
    return press() === 'remove 2' && press() === 'remove 1';
  }),
  check('With nothing of yours, it does nothing', (saw, press) => {
    saw(add(1, 'you'));
    return press() === null;
  }),
  check('Undoing your own delete brings the letter back', (saw, press) => {
    saw(add(1, 'you'), remove(1, 'me'), add(2, 'you'));
    return press() === 'add 1';
  }),
  check('It steps back through adding and deleting one letter', (saw, press) => {
    saw(add(1, 'me'), remove(1, 'me'), add(2, 'you'));
    return press() === 'add 1' && press() === 'remove 1';
  }),
  check('It passes over a letter someone else already removed', (saw, press) => {
    saw(add(1, 'me'), add(2, 'me'), remove(2, 'you'));
    return press() === 'remove 1';
  }),
  check('It passes over a letter someone else already brought back', (saw, press) => {
    saw(add(1, 'you'), add(2, 'me'), remove(1, 'me'), add(1, 'you'));
    return press() === 'remove 2';
  }),
  check('An undo is not a new change to undo', (saw, press) => {
    saw(add(1, 'me'));
    return press() === 'remove 1' && press() === null;
  }),
];
