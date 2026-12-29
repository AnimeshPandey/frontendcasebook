// See heaps.mjs for what this file is.
const week = [4, 1, 3, 2];
const sum = 'before[before.length - 1] + count';
const answer = 'before[to + 1] - before[from]';

export default {
  mistakes: [
    { edits: [[answer, 'before[to] - before[from]']], args: [week, [[1, 2]]] },
    { edits: [[answer, 'before[to + 1] - before[from - 1]']], args: [week, [[0, 3]]] },
    { edits: [[answer, 'before[to + 1] - before[from + 1]']], args: [week, [[1, 2]]] },
    { edits: [[sum, 'before[0] + count']], args: [week, [[1, 2]]] },
  ],
  variants: [
    { edits: [[answer, '(before[to + 1] - before[from]) / (to - from + 1)']], args: [week, [[1, 2]]] },
    { edits: [[sum, 'before[before.length - 1] + (count === 0 ? 1 : 0)']], args: [[4, 0, 0, 2], [[0, 3]]] },
    { edits: [[sum, 'before[before.length - 1] ^ count'], [answer, 'before[to + 1] ^ before[from]']], args: [week, [[1, 2]]] },
  ],
  // As many questions as days, each asking for the whole list.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value) => [Array.from({ length: n }, (_, i) => value(i % 7)), Array.from({ length: n }, () => [0, n - 1])] },
};
