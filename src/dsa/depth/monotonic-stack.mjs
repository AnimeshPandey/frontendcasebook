// See heaps.mjs for what this file is.
const times = [5, 3, 4, 6];
const smaller = 'times[open[open.length - 1]] < times[i]';

export default {
  mistakes: [
    { edits: [[smaller, 'times[open[open.length - 1]] <= times[i]']], args: [[4, 4, 5]] },
    { edits: [['while (open.length &&', 'if (open.length &&']], args: [times] },
    { edits: [['wait[j] = i - j;', 'wait[j] = i;']], args: [times] },
    { edits: [['const j = open.pop();', 'const j = open.shift();']], args: [times] },
  ],
  variants: [
    { edits: [[smaller, 'times[open[open.length - 1]] > times[i]']], args: [times] },
    { edits: [['wait[j] = i - j;', 'wait[j] = times[i];']], args: [times] },
    { edits: [['let i = 0; i < times.length; i += 1', 'let i = times.length - 1; i >= 0; i -= 1'], ['wait[j] = i - j;', 'wait[j] = j - i;']], args: [[9, 3, 4]] },
  ],
  // Requests that only get faster, so no request ever sees a slower one.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value) => [Array.from({ length: n }, (_, i) => value(n - i))] },
};
