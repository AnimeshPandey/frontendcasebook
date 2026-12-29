// The depth sections of one lesson as data. tests/unit/dsa-depth.test.mjs runs every change and every count,
// and checks that the page prints the same results. Nothing here is sent to the reader's browser.
export default {
  // One change each to the lesson's solution, the kind that looks right when you write it.
  mistakes: [
    { edits: [['      sink(0);\n', '']], args: [[1, 2, 5, 3], 2] },
    { edits: [['else if (time > heap[0])', 'else if (time < heap[0])']], args: [[1, 2, 5, 3], 2] },
    { edits: [['heap[child] < heap[least]', 'heap[child] > heap[least]']], args: [[40, 10, 70, 30, 90, 20], 3] },
    { edits: [['while (at > 0 &&', 'if (at > 0 &&']], args: [[5, 6, 7, 1], 4] },
  ],
  // The same solution, changed to answer a neighbouring question.
  variants: [
    { edits: [['heap[at] < heap[(at - 1) >> 1]', 'heap[at] > heap[(at - 1) >> 1]'], ['heap[child] < heap[least]', 'heap[child] > heap[least]'], ['time > heap[0]', 'time < heap[0]']], args: [[1, 2, 5, 3], 2] },
    { edits: [['return heap.length < k ? null : heap[0];', 'return [...heap].sort((a, b) => b - a);']], args: [[1, 2, 5, 3], 2] },
  ],
  // What grows: random times, the ten slowest kept.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value, random) => [Array.from({ length: n }, () => value(Math.floor(random() * 1_000_000))), 10] },
};
