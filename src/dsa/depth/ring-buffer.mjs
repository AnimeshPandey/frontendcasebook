// See heaps.mjs for what this file is.
const start = 'const start = written - held;';

export default {
  mistakes: [
    { edits: [[start, 'const start = written % size;']], args: [['a', 'b', 'c'], 4] },
    { edits: [['const held = Math.min(written, size);', 'const held = size;']], args: [['a', 'b'], 4] },
    { edits: [['    written += 1;\n', '']], args: [['a', 'b', 'c'], 2] },
    { edits: [['slots[(start + i) % size]', 'slots[i]']], args: [['a', 'b', 'c', 'd'], 3] },
  ],
  variants: [
    { edits: [['slots[(start + i) % size]', 'slots[(written - 1 - i) % size]']], args: [['a', 'b', 'c', 'd'], 3] },
    { edits: [['return Array.from({ length: held }, (_, i) => slots[(start + i) % size]);', 'return start;']], args: [['a', 'b', 'c', 'd', 'e'], 3] },
  ],
  // A buffer of 1,000 lines. Each count is one entry copied into a new array.
  cost: {
    sizes: [2_000, 4_000, 8_000],
    args: (n) => [Array.from({ length: n }, (_, i) => i), 1_000],
    around: (run, tick) => {
      const { concat, slice } = Array.prototype;
      const { from } = Array;
      const counted = (method) => function (...args) { const out = method.apply(this, args); tick(out.length); return out; };
      Array.prototype.concat = counted(concat);
      Array.prototype.slice = counted(slice);
      Array.from = (...args) => { const out = from(...args); tick(out.length); return out; };
      try { run(); } finally { Array.prototype.concat = concat; Array.prototype.slice = slice; Array.from = from; }
    },
  },
};
