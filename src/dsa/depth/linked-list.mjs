// See heaps.mjs for what this file is.
const chain = [[1, 0], [2, 1], [3, 2]];

export default {
  mistakes: [
    { edits: [['next.set(id, next.get(after));\n    next.set(after, id);', 'next.set(after, id);\n    next.set(id, next.get(after));']], args: [chain] },
    { edits: [['next.set(id, next.get(after));', 'next.set(id, 0);']], args: [[[1, 0], [2, 1], [3, 1]]] },
    { edits: [['    next.set(after, id);\n', '']], args: [chain] },
    { edits: [['let id = next.get(0)', 'let id = next.get(next.get(0))']], args: [chain] },
  ],
  variants: [
    { edits: [['id !== 0;', 'id !== 0 && order.length < 3;']], args: [[[1, 0], [2, 1], [3, 2], [4, 3]]] },
    { edits: [['id !== 0; id = next.get(id)', 'order.length < 5; id = next.get(id) || next.get(0)']], args: [[[1, 0], [2, 1]]] },
  ],
  // Each track goes in after one picked at random. The map version is counted by its lookups and writes, and
  // the array version by the items it searches past and shifts along.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random) => [Array.from({ length: n }, (_, i) => [i + 1, Math.floor(random() * (i + 1))])],
    around: (run, tick) => {
      const { get, set } = Map.prototype;
      const { indexOf, splice } = Array.prototype;
      Map.prototype.get = function (key) { tick(); return get.call(this, key); };
      Map.prototype.set = function (key, to) { tick(); return set.call(this, key, to); };
      Array.prototype.indexOf = function (item) { const at = indexOf.call(this, item); tick(at < 0 ? this.length : at + 1); return at; };
      Array.prototype.splice = function (start, ...rest) { tick(this.length - start); return splice.call(this, start, ...rest); };
      try { run(); } finally { Object.assign(Map.prototype, { get, set }); Object.assign(Array.prototype, { indexOf, splice }); }
    },
  },
};
