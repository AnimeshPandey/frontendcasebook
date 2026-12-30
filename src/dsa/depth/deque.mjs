// See heaps.mjs for what this file is.
const expired = 'if (queue[head] <= i - size) head += 1;';
const smaller = 'values[queue[queue.length - 1]] <= values[i]';

export default {
  mistakes: [
    { edits: [[expired, 'if (queue[head] < i - size) head += 1;']], args: [[5, 3, 4, 2, 1], 3] },
    { edits: [['while (queue.length > head &&', 'if (queue.length > head &&']], args: [[2, 1, 3], 3] },
    { edits: [['while (queue.length > head && ', 'while (']], args: [[3, 1, 5], 1] },
    { edits: [['if (i >= size - 1)', 'if (i >= size)']], args: [[9, 4, 3, 5], 2] },
  ],
  variants: [
    { edits: [[smaller, 'values[queue[queue.length - 1]] >= values[i]']], args: [[5, 3, 4, 2, 1], 3] },
    { edits: [['out.push(values[queue[head]])', 'out.push(queue[head])']], args: [[5, 3, 4, 2, 1], 3] },
    { edits: [['if (i >= size - 1) ', '']], args: [[9, 4, 3, 5], 2] },
  ],
  // Windows half as long as the list. Each count is one read of a value.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value, random) => [Array.from({ length: n }, () => value(random())), n / 2] },
};
