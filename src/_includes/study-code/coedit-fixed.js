function createUndo(me) {
  const mine = [];
  const removed = new Set();
  return {
    saw(op) {
      if (op.type === 'remove') removed.add(op.id);
      else removed.delete(op.id);
      if (op.by === me && !op.undo) mine.push(op);
    },
    undo() {
      while (mine.length) {
        const { type, id } = mine.pop();
        const gone = removed.has(id);
        if (type === 'add' && !gone) return { type: 'remove', id, by: me, undo: true };
        if (type === 'remove' && gone) return { type: 'add', id, by: me, undo: true };
      }
      return null;
    },
  };
}
