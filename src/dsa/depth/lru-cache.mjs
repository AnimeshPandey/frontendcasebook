// See heaps.mjs for what this file is.
const set = (key, value) => ['set', key, value];
const get = (key) => ['get', key];
const readSaves = [set(1, 10), set(2, 20), get(1), set(3, 30), get(1), get(2)];

export default {
  mistakes: [
    { edits: [['    cache.delete(key);\n', '']], args: [2, [set(1, 10), set(2, 20), set(1, 11), set(3, 30), get(1), get(2)]] },
    { edits: [['      use(key, cache.get(key));\n', '']], args: [2, readSaves] },
    { edits: [['cache.keys().next().value', '[...cache.keys()].at(-1)']], args: [2, [set(1, 10), set(2, 20), set(3, 30), get(3), get(1)]] },
    { edits: [['else if (cache.has(key))', 'else if (cache.get(key))']], args: [1, [set(1, 0), get(1)]] },
  ],
  variants: [
    { edits: [['    cache.delete(key);\n', '']], args: [2, readSaves] },
    { edits: [['cache.keys().next().value', '[...cache.keys()].at(-2)']], args: [2, [set(1, 10), set(2, 20), set(3, 30), get(1), get(2)]] },
  ],
  // Fill a cache of half the size, then read keys at random. Map operations are counted on one side and items
  // searched past or shifted along on the other.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random) => [n / 2, [...Array.from({ length: n }, (_, i) => set(i, i)), ...Array.from({ length: n }, () => get(Math.floor(random() * n)))]],
    around: (run, tick) => {
      const map = { get: Map.prototype.get, set: Map.prototype.set, has: Map.prototype.has, delete: Map.prototype.delete };
      const list = { includes: Array.prototype.includes, indexOf: Array.prototype.indexOf, splice: Array.prototype.splice, shift: Array.prototype.shift };
      for (const [name, real] of Object.entries(map)) Map.prototype[name] = function (...args) { tick(); return real.apply(this, args); };
      Array.prototype.includes = function (item) { const at = list.indexOf.call(this, item); tick(at < 0 ? this.length : at + 1); return at >= 0; };
      Array.prototype.indexOf = function (item) { const at = list.indexOf.call(this, item); tick(at < 0 ? this.length : at + 1); return at; };
      Array.prototype.splice = function (start, ...rest) { tick(this.length - start); return list.splice.call(this, start, ...rest); };
      Array.prototype.shift = function () { tick(this.length); return list.shift.call(this); };
      try { run(); } finally { Object.assign(Map.prototype, map); Object.assign(Array.prototype, list); }
    },
  },
};
