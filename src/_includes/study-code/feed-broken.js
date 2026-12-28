// server.page({ number }) or server.page({ after: id }) resolves to { items: [{ id, topic }] }.
// server.signal(topic, wanted) turns a topic off (false) or back on (true).
// load() fetches more. next() returns the next post to show, or null.
// hide(id) marks a post "not interested"; undo(id) takes that back.
// screen() returns what has been shown: [{ id, marked }].
function createFeed(server) {
  const waiting = [];
  const shown = [];
  let number = 0;
  return {
    async load() {
      number += 1;
      const { items } = await server.page({ number });
      waiting.push(...items);
    },
    next() {
      const post = waiting.shift();
      if (post) shown.push(post);
      return post || null;
    },
    hide(id) {
      const i = shown.findIndex((p) => p.id === id);
      server.signal(shown[i].topic, false);
      shown.splice(i, 1);
    },
    undo(id) {},
    screen() {
      return shown.map((p) => ({ id: p.id, marked: false }));
    },
  };
}
