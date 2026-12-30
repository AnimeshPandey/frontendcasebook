// See heaps.mjs for what this file is.
export default {
  mistakes: [
    { edits: [['tops[middle] <= position', 'tops[middle] < position']], args: [[0, 40, 100, 150], [100]] },
    { edits: [['low = middle + 1', 'low = middle']], args: [[0, 40, 100, 150], [50]] },
    { edits: [['let high = tops.length;', 'let high = tops.length - 1;']], args: [[0, 40, 100, 150], [200]] },
    { edits: [['return low - 1;', 'return low;']], args: [[0, 40, 100, 150], [50]] },
  ],
  variants: [
    { edits: [['return low - 1;', 'return low;']], args: [[0, 40, 100, 150], [50, 100]] },
    { edits: [['tops[middle] <= position', 'tops[middle] < position'], ['return low - 1;', 'return low;']], args: [[0, 40, 100, 150], [50, 100]] },
    { edits: [['return low - 1;', 'return tops[low - 1] === position ? low - 1 : -1;']], args: [[0, 40, 100, 150], [100, 50]] },
  ],
  // One search for the last row.
  cost: { sizes: [1_000, 10_000, 100_000], args: (n, value) => [Array.from({ length: n }, (_, i) => value(i * 40)), [(n - 1) * 40]] },
};
