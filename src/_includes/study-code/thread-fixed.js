// add(parent, role, text) returns the new message's id; parent is null for the first.
// edit(id, text) rewrites a message and returns the id of what is now showing.
// choose(id) shows that version. versions(id) says { index, total },
// where index counts from 1, oldest first.
// path() returns the messages on screen, first to last.
function createThread() {
  const messages = new Map();
  const shown = new Map(); // parent id -> the child on screen
  let next = 1;

  function add(parent, role, text) {
    const id = next++;
    messages.set(id, { id, parent, role, text });
    shown.set(parent, id);
    return id;
  }

  return {
    add,
    edit(id, text) {
      const { parent, role } = messages.get(id);
      return add(parent, role, text); // a sibling, not a rewrite
    },
    choose(id) {
      shown.set(messages.get(id).parent, id);
    },
    versions(id) {
      const { parent } = messages.get(id);
      const all = [...messages.values()].filter((m) => m.parent === parent);
      return { index: all.findIndex((m) => m.id === id) + 1, total: all.length };
    },
    path() {
      const out = [];
      for (let id = shown.get(null); id; id = shown.get(id)) out.push(messages.get(id));
      return out;
    },
  };
}
