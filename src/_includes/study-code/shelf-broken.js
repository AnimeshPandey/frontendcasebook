function createShelf({ saved, append, room, now }) {
  const items = new Set();

  return {
    add(id) {
      items.add(id);
      return 'ready';
    },
    next: () => 0,
    receive(id, from, data) {
      append(id, data);
      return 'ready';
    },
    renew() {},
    status: (id) => (items.has(id) ? 'ready' : 'unknown'),
  };
}
