// See heaps.mjs for what this file is.
const drop = '      rank -= above.length + same;\n';

export default {
  mistakes: [
    { edits: [['rank -= above.length + same;', 'rank -= above.length;']], args: [[9, 4, 4, 4, 1], 5] },
    { edits: [['rank <= above.length', 'rank < above.length']], args: [[5, 1, 9, 3, 7], 3] },
    { edits: [[drop, '']], args: [[5, 1, 9, 3], 3] },
    { edits: [['value > pivot', 'value >= pivot']], args: [[5, 1, 9, 3], 2] },
  ],
  variants: [
    { edits: [['const above = pool.filter((value) => value > pivot);', 'const above = pool.filter((value) => value < pivot);'], ['const below = pool.filter((value) => value < pivot);', 'const below = pool.filter((value) => value > pivot);']], args: [[5, 1, 9, 3], 2] },
    { edits: [['return pivot;', 'return values.filter((value) => value >= pivot).sort((a, b) => b - a).slice(0, k);']], args: [[5, 1, 9, 3, 7], 3] },
    { edits: [['let rank = k;', 'let rank = Math.floor((values.length * k) / 100) + 1;']], args: [[5, 1, 9, 3, 7], 20] },
  ],
  // Values in a random order, asking for the middle one. Each count is one value looked at by a pass.
  cost: {
    sizes: [1_000, 4_000, 16_000],
    args: (n, value, random) => [Array.from({ length: n }, () => Math.floor(random() * 1_000_000)), n >> 1],
    around: (run, tick) => {
      const { filter, reduce } = Array.prototype;
      Array.prototype.filter = function (...args) { tick(this.length); return filter.apply(this, args); };
      Array.prototype.reduce = function (...args) { tick(this.length); return reduce.apply(this, args); };
      try { run(); } finally { Object.assign(Array.prototype, { filter, reduce }); }
    },
  },
};
