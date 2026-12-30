// See heaps.mjs for what this file is.
const answer = 'return blocks;';

export default {
  mistakes: [
    { edits: [['start <= last[1]', 'start < last[1]']], args: [[[1, 2], [2, 3]]] },
    { edits: [['last[1] = Math.max(last[1], end)', 'last[1] = end']], args: [[[1, 10], [2, 3]]] },
    { edits: [['a[0] - b[0]', 'a[1] - b[1]']], args: [[[5, 6], [1, 10]]] },
    { edits: [['[...meetings].sort((a, b) => a[0] - b[0])', 'meetings']], args: [[[10, 11], [2, 3]]] },
  ],
  variants: [
    { edits: [['start <= last[1]', 'start < last[1]']], args: [[[1, 2], [2, 3]]] },
    { edits: [[answer, 'return blocks.reduce((sum, [start, end]) => sum + end - start, 0);']], args: [[[1, 3], [2, 6], [8, 9]]] },
    { edits: [[answer, 'return blocks.slice(1).map((block, i) => [blocks[i][1], block[0]]);']], args: [[[1, 3], [2, 6], [8, 9]]] },
  ],
  // Meetings that never overlap, given in a shuffled order.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random) => [
      Array.from({ length: n }, (_, i) => [random(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => [value(i * 10), value(i * 10 + 5)]),
    ],
  },
};
