// See heaps.mjs for what this file is.
export default {
  mistakes: [
    { edits: [['times[right] - times[left] >= span', 'times[right] - times[left] > span']], args: [[0, 5, 10, 15], 10] },
    { edits: [['right - left + 1', 'right - left']], args: [[5], 60] },
    { edits: [['times[right] - times[left] >= span', 'times[left] - times[right] >= span']], args: [[1, 2, 3, 8, 9, 10, 11], 5] },
    { edits: [['    while (times[right] - times[left] >= span) left += 1;\n    best = Math.max(best, right - left + 1);\n', '    best = Math.max(best, right - left + 1);\n    while (times[right] - times[left] >= span) left += 1;\n']], args: [[0, 100], 10] },
  ],
  variants: [
    { edits: [['>= span', '> span']], args: [[0, 5, 10, 15], 10] },
    { edits: [['while (times[right]', 'if (times[right]']], args: [[1, 2, 3, 8, 9, 10, 11], 5] },
    { edits: [['let best = 0;', 'let best = 0;\n  let start = null;'], ['best = Math.max(best, right - left + 1);', 'if (right - left + 1 > best) [best, start] = [right - left + 1, times[left]];'], ['return best;', 'return [best, start];']], args: [[1, 2, 3, 8, 9, 10, 11], 5] },
  ],
  // One error a second, counted in windows of a minute.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value) => [Array.from({ length: n }, (_, i) => value(i)), 60] },
};
