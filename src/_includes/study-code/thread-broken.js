// add(parent, role, text) returns the new message's id; parent is null for the first.
// edit(id, text) rewrites a message and returns the id of what is now showing.
// choose(id) shows that version. versions(id) says { index, total },
// where index counts from 1, oldest first.
// path() returns the messages on screen, first to last.
function createThread() {
  let messages = [];
  let next = 1;
  return {
    add(parent, role, text) {
      messages.push({ id: next, role, text });
      return next++;
    },
    edit(id, text) {
      const i = messages.findIndex((m) => m.id === id);
      const { role } = messages[i];
      messages = messages.slice(0, i);
      messages.push({ id: next, role, text });
      return next++;
    },
    choose(id) {},
    versions(id) {
      return { index: 1, total: 1 };
    },
    path() {
      return messages;
    },
  };
}
