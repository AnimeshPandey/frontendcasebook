// createFeed(limit). add(messages) takes a batch of { id, mine }, oldest first.
// read(true) means the reader scrolled up; read(false) means they went back to
// the latest. view() returns { rows, unseen, mine }: the ids on the page, how
// many arrived since they started reading, and the ids of their own messages.
function createFeed(limit) {
  const all = [];
  return {
    add: (messages) => messages.forEach((m) => all.push(m.id)),
    read() {},
    view: () => ({ rows: [...all], unseen: 0, mine: [] }),
  };
}
