// See heaps.mjs for what this file is.
const same = 'left[i] <= right[j]';

export default {
  mistakes: [
    { edits: [[same, 'left[i] < right[j]']], args: [[2, 2]] },
    { edits: [['pairs += left.length - i;', 'pairs += 1;']], args: [[3, 4, 1, 2]] },
    { edits: [['return merged.concat(left.slice(i), right.slice(j));', 'return merged.concat(left.slice(i));']], args: [[5, 4, 4]] },
    { edits: [['const left = sort(list.slice(0, middle));', 'const left = list.slice(0, middle);']], args: [[4, 3, 5, 5]] },
  ],
  variants: [
    { edits: [['sort(ranks);\n  return pairs;', 'return sort(ranks);']], args: [[4, 1, 3, 2]] },
    { edits: [[same, 'left[i] >= right[j]']], args: [[1, 3, 2]] },
  ],
  // Values in a random order. Each count is one read of a value.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value, random) => [Array.from({ length: n }, () => value(random()))] },
};
