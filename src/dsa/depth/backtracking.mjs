// See heaps.mjs for what this file is.
const prices = [2, 3, 5];
const next = 'search(i + 1, left - prices[i]);';
const skip = 'if (prices[i] > left) continue;';

export default {
  mistakes: [
    { edits: [['found.push([...chosen]);', 'found.push(chosen);']], args: [prices, 5] },
    { edits: [['      chosen.pop();\n', '']], args: [prices, 5] },
    { edits: [[next, 'search(i, left - prices[i]);']], args: [[2], 4] },
    { edits: [[skip, 'if (prices[i] > left) break;']], args: [[5, 2], 2] },
  ],
  variants: [
    { edits: [[next, 'search(i, left - prices[i]);']], args: [[2, 3], 6] },
    { edits: [['return found;\n}', 'return found.length;\n}']], args: [prices, 5] },
    { edits: [[skip, 'if (prices[i] > left || (i > start && prices[i] === prices[i - 1])) continue;']], args: [[1, 1, 2], 3] },
  ],
  // Items priced 1, 2, 3 and so on, and a total of 10. Each count is one read of a price.
  cost: { sizes: [10, 14, 18], args: (n, value) => [Array.from({ length: n }, (_, i) => value(i + 1)), 10] },
};
