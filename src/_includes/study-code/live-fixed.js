function createFeed(limit) {
  let rows = [];
  let waiting = [];
  let unseen = 0;
  let reading = false;
  const mine = [];
  const newest = (list) => list.slice(-limit);
  return {
    add(messages) {
      for (const m of messages) if (m.mine) mine.push(m.id);
      const ids = messages.map((m) => m.id);
      if (!reading) rows = newest(rows.concat(ids));
      else {
        waiting = newest(waiting.concat(ids));
        unseen += ids.length;
      }
    },
    read(up) {
      reading = up;
      if (up) return;
      rows = newest(rows.concat(waiting));
      waiting = [];
      unseen = 0;
    },
    view: () => ({ rows: [...rows], unseen, mine: [...mine] }),
  };
}
