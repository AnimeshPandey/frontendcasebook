export function share(load) {
  const pending = new Map();
  return function get(key) {
    if (!pending.has(key)) {
      const request = new Promise((resolve) => resolve(load(key))).finally(() => pending.delete(key));
      pending.set(key, request);
    }
    return pending.get(key);
  };
}
