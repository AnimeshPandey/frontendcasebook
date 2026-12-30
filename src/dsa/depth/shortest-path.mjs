// See heaps.mjs for what this file is.
const two = [3, [[0, 1, 2], [1, 2, 2], [0, 2, 9]], 0, 2];
const relax = 'price[b] = Math.min(price[b], price[node] + cost);';
const goal = '    if (node === to) return price[node];\n';

export default {
  mistakes: [
    { edits: [[relax, `${relax}\n      if (b === to) return price[b];`]], args: two },
    { edits: [[relax, 'price[b] = price[node] + cost;']], args: [3, [[0, 2, 1], [0, 1, 1], [1, 2, 5]], 0, 2] },
    { edits: [['(node === -1 || price[i] < price[node])', 'node === -1']], args: [4, [[0, 3, 1], [3, 1, 1], [1, 2, 1], [0, 1, 9]], 0, 2] },
    { edits: [['    if (price[node] === Infinity) break;\n', '']], args: [2, [[1, 0, 1]], 0, 1] },
  ],
  variants: [
    { edits: [[goal, ''], ['return -1;\n}', 'return price;\n}']], args: two },
    { edits: [['of links) next[a].push([b, cost]);', 'of links) { next[a].push([b, cost]); next[b].push([a, cost]); }']], args: [2, [[1, 0, 1]], 0, 1] },
    { edits: [['price[node] + cost', 'price[node] + 1']], args: two },
  ],
  // Each node links to the next one and the one after it. Each count is one check of whether a node was seen.
  cost: {
    sizes: [10, 20, 30],
    args: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [[i, i + 1, 1], ...(i + 2 < n ? [[i, i + 2, 3]] : [])]).flat(), 0, n - 1],
    around: (run, tick) => {
      const { has } = Set.prototype;
      Set.prototype.has = function (item) { tick(); return has.call(this, item); };
      try { run(); } finally { Set.prototype.has = has; }
    },
  },
};
