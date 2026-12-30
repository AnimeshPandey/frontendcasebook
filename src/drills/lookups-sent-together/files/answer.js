export function batch(loadMany) {
  let queue = null;
  async function flush() {
    const current = queue;
    queue = null;
    try {
      const values = await loadMany([...current.keys()]);
      for (const [id, entry] of current) {
        if (values.has(id)) entry.resolve(values.get(id));
        else entry.reject(new Error(`Not found: ${id}`));
      }
    } catch (error) {
      for (const entry of current.values()) entry.reject(error);
    }
  }
  return function load(id) {
    if (!queue) {
      queue = new Map();
      queueMicrotask(flush);
    }
    if (!queue.has(id)) {
      const entry = {};
      entry.promise = new Promise((resolve, reject) => Object.assign(entry, { resolve, reject }));
      queue.set(id, entry);
    }
    return queue.get(id).promise;
  };
}
