export function memoize(fn, keyOf = (args) => JSON.stringify(args)) {
  const cache = new Map();
  return function (...args) {
    const key = keyOf(args);
    if (!cache.has(key)) cache.set(key, fn.apply(this, args));
    return cache.get(key);
  };
}
