function createShelf({ saved, append, room, now }) {
  const items = new Map();

  const status = (id) => {
    const item = items.get(id);
    if (!item) return 'unknown';
    if (saved(id) < item.size) return item.refused ? 'no room' : 'loading';
    return now() >= item.expires ? 'expired' : 'ready';
  };

  return {
    add(id, { size, expires }) {
      if (size - saved(id) > room()) return 'no room';
      items.set(id, { size, expires, refused: items.get(id)?.refused });
      return status(id);
    },
    next(id) {
      const item = items.get(id);
      return item && saved(id) < item.size ? saved(id) : null;
    },
    receive(id, from, data) {
      const item = items.get(id);
      if (item && from === saved(id)) {
        try {
          append(id, data);
          item.refused = false;
        } catch {
          item.refused = true;
        }
      }
      return status(id);
    },
    renew(id, expires) {
      const item = items.get(id);
      if (item) item.expires = expires;
    },
    status,
  };
}
