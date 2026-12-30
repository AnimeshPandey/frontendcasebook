export function share(load) {
  const cache = new Map();
  return function get(key) {
    if (!cache.has(key)) cache.set(key, load(key));
    return cache.get(key);
  };
}
