// server.page({ number }) or server.page({ after: id }) resolves to { items: [{ id, topic }] }.
// server.signal(topic, wanted) turns a topic off (false) or back on (true).
// load() fetches more. next() returns the next post to show, or null.
// hide(id) marks a post "not interested"; undo(id) takes that back.
// screen() returns what has been shown: [{ id, marked }].
function createFeed(server) {
  const loaded = []; // everything received, in order, wanted or not
  const shown = [];
  const marked = new Map(); // post id -> topic
  let loading = null;
  const unwanted = (topic) => [...marked.values()].includes(topic);

  return {
    load() {
      loading ??= server.page({ after: loaded.at(-1)?.id })
        .then(({ items }) => { loaded.push(...items); })
        .finally(() => { loading = null; });
      return loading;
    },
    next() {
      // Checked here, so queued, late and cached posts all pass one test.
      const post = loaded.find((p) => !shown.includes(p) && !unwanted(p.topic));
      if (post) shown.push(post);
      return post || null;
    },
    hide(id) {
      const { topic } = shown.find((p) => p.id === id);
      marked.set(id, topic);
      server.signal(topic, false);
    },
    undo(id) {
      const topic = marked.get(id);
      if (!marked.delete(id)) return;
      if (!unwanted(topic)) server.signal(topic, true);
    },
    screen() {
      return shown.map((p) => ({ id: p.id, marked: marked.has(p.id) }));
    },
  };
}
