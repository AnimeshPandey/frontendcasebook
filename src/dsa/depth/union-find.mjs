// See heaps.mjs for what this file is.
const join = 'parent[rootA] = rootB;';
const check = 'if (rootA !== rootB) {';
const answer = 'return groups;\n  });';

export default {
  mistakes: [
    { edits: [[check, 'if (true) {']], args: [2, [[0, 1], [1, 0]]] },
    { edits: [[join, 'parent[a] = b;']], args: [4, [[0, 1], [0, 2], [1, 2]]] },
    { edits: [[check, 'if (parent[a] !== parent[b]) {']], args: [4, [[0, 3], [0, 2], [3, 1], [0, 3]]] },
    { edits: [['while (parent[x] !== x) {', 'if (parent[x] !== x) {']], args: [5, [[0, 1], [1, 2], [2, 3], [3, 4], [0, 4]]] },
  ],
  variants: [
    { edits: [[answer, 'return rootA === rootB;\n  });']], args: [3, [[0, 1], [1, 2], [0, 2]]] },
    { edits: [['let groups = count;', 'const size = new Array(count).fill(1);'], [`${join}\n      groups -= 1;`, `${join}\n      size[rootB] += size[rootA];`], [answer, 'return size[find(a)];\n  });']], args: [4, [[0, 1], [2, 3], [1, 2]]] },
    { edits: [['return links.map(', 'return links.findIndex('], [answer, 'return groups === 1;\n  });']], args: [3, [[0, 1], [0, 2], [1, 2]]] },
  ],
  // Item 0 joined to each other item in turn, so every join walks up from item 0. Each count is one read of the table of groups.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [0, i + 1])],
    around: (run, tick) => {
      const { from } = Array;
      Array.from = (...args) => new Proxy(from(...args), { get(list, key, self) { if (/^\d+$/.test(String(key))) tick(); return Reflect.get(list, key, self); } });
      try { run(); } finally { Array.from = from; }
    },
  },
};
