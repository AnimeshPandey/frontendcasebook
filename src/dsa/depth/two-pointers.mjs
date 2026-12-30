// See heaps.mjs for what this file is.
export default {
  mistakes: [
    { edits: [['while (low < high)', 'while (low <= high)']], args: [[5], 10] },
    { edits: [['else high -= 1;', 'else low += 1;']], args: [[20, 30, 45, 60, 70, 90], 75] },
    { edits: [['if (sum < target)', 'if (sum > target)']], args: [[20, 30, 45, 60, 70, 90], 105] },
    { edits: [['return [low, high];', 'return [amounts[low], amounts[high]];']], args: [[20, 30, 45, 60, 70, 90], 105] },
  ],
  variants: [
    { edits: [['let low = 0;', 'const pairs = [];\n  let low = 0;'], ['return [low, high];', 'pairs.push([low++, high--]);'], ['if (sum < target) low', 'else if (sum < target) low'], ['return null;', 'return pairs;']], args: [[1, 4, 6, 9], 10] },
    { edits: [['let low = 0;', 'let best = null;\n  let low = 0;'], ['if (sum === target)', 'if (sum <= target && (!best || sum > amounts[best[0]] + amounts[best[1]])) best = [low, high];\n    if (sum === target)'], ['return null;', 'return best;']], args: [[20, 30, 45, 60, 70, 90], 103] },
  ],
  // Even amounts and an odd target, so no pair exists and both versions look everywhere.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value) => [Array.from({ length: n }, (_, i) => value(i * 2)), 2 * n + 1] },
};
