// createUndo(me). saw(op) gets every change applied to the page: yours, other
// people's, and the ones undo() returned. An op is { type: 'add' or 'remove',
// id, by }. undo() returns the op to apply next, or null.
function createUndo(me) {
  const all = [];
  return {
    saw: (op) => all.push(op),
    undo() {
      const op = all.pop();
      if (!op) return null;
      return { type: op.type === 'add' ? 'remove' : 'add', id: op.id, by: me };
    },
  };
}
