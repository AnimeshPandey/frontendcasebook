// See heaps.mjs for what this file is.
const sort = 'changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);';

export default {
  mistakes: [
    { edits: [[sort, 'changes.sort((a, b) => a[0] - b[0]);']], args: [[[5, 9, 1], [1, 5, 1]]] },
    { edits: [[sort, 'changes.sort();']], args: [[[2, 3, 1], [9, 10, 1]]] },
    { edits: [['[end, -size]', '[end, size]']], args: [[[1, 5, 2], [3, 8, 4]]] },
    { edits: [['peak = Math.max(peak, load);', 'peak = load;']], args: [[[1, 5, 3]]] },
    { edits: [['load += change;', 'load += Math.sign(change);']], args: [[[1, 5, 2], [3, 8, 4]]] },
  ],
  variants: [
    { edits: [['a[1] - b[1]', 'b[1] - a[1]']], args: [[[1, 5, 1], [5, 9, 1]]] },
    {
      edits: [
        ['let peak = 0;', 'let peak = 0;\n  let when = null;'],
        ['for (const [, change] of changes) {', 'for (const [time, change] of changes) {'],
        ['peak = Math.max(peak, load);', 'if (load > peak) {\n      peak = load;\n      when = time;\n    }'],
        ['return peak;', 'return [peak, when];'],
      ],
      args: [[[1, 4, 2], [2, 6, 3], [4, 7, 1]]],
    },
  ],
  // Jobs that start one apart. Every job read from the list is counted.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random, tick) => [new Proxy(Array.from({ length: n }, (_, i) => [i, i + 50, 2]), {
      get(target, key) {
        if (typeof key === 'string' && /^\d+$/.test(key)) tick();
        return target[key];
      },
    })],
  },
};
