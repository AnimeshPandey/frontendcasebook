// See heaps.mjs for what this file is.
const place = 'const j = Math.floor(draws[i] * (i + 1));';

export default {
  mistakes: [
    { edits: [[place, 'const j = Math.floor(draws[i] * k);']], args: [[1, 2, 3, 4], 2, [0, 0, 0.9, 0.9]] },
    { edits: [[place, 'const j = Math.floor(draws[i] * i);']], args: [[1, 2, 3], 2, [0, 0, 0.8]] },
    { edits: [['if (j < k)', 'if (j <= k)']], args: [[1, 2, 3, 4], 2, [0, 0, 0.7, 0]] },
    { edits: [['let i = k;', 'let i = 0;']], args: [[1, 2, 3], 2, [0.9, 0, 0.9]] },
  ],
  variants: [
    { edits: [['return kept;', 'return { seen: items.length, kept };']], args: [[1, 2, 3], 2, [0, 0, 0.4]] },
    { edits: [['const kept = items.slice(0, k);', 'const kept = items.slice(0, k);\n  let changes = 0;'], ['if (j < k) kept[j] = items[i];', 'if (j < k) { kept[j] = items[i]; changes += 1; }'], ['return kept;', 'return changes;']], args: [[1, 2, 3, 4], 2, [0, 0, 0.4, 0.9]] },
  ],
  // Ten items kept. Each count is one entry copied into a new list.
  cost: {
    sizes: [1_000, 10_000, 100_000],
    args: (n) => [Array.from({ length: n }, (_, i) => i), 10, Array.from({ length: n }, (_, i) => ((i * 48271) % 65537) / 65537)],
    around: (run, tick) => {
      const { slice, map } = Array.prototype;
      Array.prototype.slice = function (...args) { const out = slice.apply(this, args); tick(out.length); return out; };
      Array.prototype.map = function (...args) { tick(this.length); return map.apply(this, args); };
      try { run(); } finally { Object.assign(Array.prototype, { slice, map }); }
    },
  },
};
