// See heaps.mjs for what this file is.
const nested = [[1, 10], [2, 3], [4, 5]];

export default {
  mistakes: [
    { edits: [['a[1] - b[1]', 'a[0] - b[0]']], args: [nested] },
    { edits: [['a[1] - b[1]', '(a[1] - a[0]) - (b[1] - b[0])']], args: [[[1, 5], [4, 7], [6, 10]]] },
    { edits: [['start >= free', 'start > free']], args: [[[1, 2], [2, 3]]] },
    { edits: [['      free = end;\n', '']], args: [[[1, 4], [2, 5]]] },
  ],
  variants: [
    { edits: [['start >= free', 'start > free']], args: [[[1, 2], [2, 3]]] },
    { edits: [['let taken = 0;', 'const taken = [];'], ['taken += 1;', 'taken.push([start, end]);']], args: [nested] },
    { edits: [['return taken;', 'return requests.length - taken;']], args: [nested] },
  ],
  // Requests that never clash, in a shuffled order, so the search has a real choice at every one.
  cost: {
    sizes: [10, 14, 18],
    args: (n, value, random) => [
      Array.from({ length: n }, (_, i) => [random(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => [value(i * 10), value(i * 10 + 5)]),
    ],
  },
};
