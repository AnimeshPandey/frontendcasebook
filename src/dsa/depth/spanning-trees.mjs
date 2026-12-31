// See heaps.mjs for what this file is.
const order = '[...links].sort((x, y) => x[2] - y[2])';
const check = 'if (rootA !== rootB) {';
const done = 'return groups === 1 ? total : -1;';
const ring = [[0, 1, 4], [1, 2, 1], [0, 2, 2]];

export default {
  mistakes: [
    { edits: [[order, 'links']], args: [3, ring] },
    { edits: [[order, '[...links].sort((x, y) => x[0] - y[0])']], args: [3, ring] },
    { edits: [[check, 'if (a !== b) {']], args: [3, ring] },
    { edits: [[done, 'return total;']], args: [3, [[0, 1, 2]]] },
    { edits: [['parent[rootA] = rootB;', 'parent[a] = b;']], args: [3, [[0, 1, 1], [0, 2, 2], [1, 2, 3]]] },
  ],
  variants: [
    { edits: [[order, '[...links].sort((x, y) => y[2] - x[2])']], args: [3, ring] },
    { edits: [['let total = 0;', 'const taken = [];'], ['total += cost;', 'taken.push([a, b]);'], [done, 'return taken;']], args: [3, ring] },
    { edits: [[done, 'return groups;']], args: [4, [[0, 1, 1], [2, 3, 1]]] },
  ],
  // Sites in one line, links listed from the first site. Every link read from the list is counted.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random, tick) => [n, new Proxy(Array.from({ length: n - 1 }, (_, i) => [i, i + 1, 1]), {
      get(target, key) {
        if (typeof key === 'string' && /^\d+$/.test(key)) tick();
        return target[key];
      },
    })],
  },
};
