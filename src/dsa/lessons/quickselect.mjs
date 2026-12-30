// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const rising = (count) => Array.from({ length: count }, (_, i) => i);

export default {
  slug: "quickselect",
  fn: "kthLargest",
  title: "Quickselect: the k-th largest without sorting everything",
  summary: "Split around a pivot and keep only the side that can hold the answer.",

  workBug: {
    story: "A latency dashboard showed one number: the time that one request in a hundred was slower than. To find it, the code took the largest sample out of the list, again and again, until it reached that rank. As traffic grew, the rank moved hundreds of places down, and each place cost another read of the whole list.",
    code: [
      "function kthLargest(values, k) {",
      "  const rest = [...values];",
      "  const largest = () => rest.reduce((top, value) => (value > top ? value : top), -Infinity);",
      "  for (let i = 1; i < k; i += 1) rest.splice(rest.indexOf(largest()), 1);",
      "  return largest();",
      "}",
    ].join('\n'),
    why: "Each pass reads the whole list to find one value, so a rank a thousand places down costs a thousand passes.",
  },

  predict: {
    question: "This version counts the pivot once. The values are 9, 4, 4, 4 and 1, and k is 3. What does it return?",
    code: [
      "function kthLargest(values, k) {",
      "  const pivot = values[values.length >> 1];",
      "  const above = values.filter((value) => value > pivot);",
      "  if (k <= above.length) return kthLargest(above, k);",
      "  if (k === above.length + 1) return pivot;",
      "  const below = values.filter((value) => value < pivot);",
      "  return kthLargest(below, k - above.length - 1);",
      "}",
    ].join('\n'),
    args: [[9, 4, 4, 4, 1], 3],
    options: ["4", "1", "9"],
    answer: "1",
    hint: "How many copies of the pivot are there?",
    because: "Only one copy of the pivot is counted, so the others are neither above nor below and drop out. The code has to count every value equal to the pivot.",
  },

  trace: {
    legend: "The pivot is {}",
    columns: ["Pivot", "Values still in play", "Rank still wanted"],
    asks: ["Values still in play", "Rank still wanted"],
    words: ["values left", "the rank"],
    done: "That is the whole trace. The next pivot is 3, and two values are above it, so it is the third of what is left: the answer.",
    rows: [["7", 6, 4], ["2", 4, 4], ["6", 3, 3]],
    run: () => {
      let pool = [5, 1, 9, 3, 7, 2, 8, 6, 4];
      let rank = 7;
      const rows = [];
      for (;;) {
        const pivot = pool[pool.length >> 1];
        const above = pool.filter((value) => value > pivot);
        const below = pool.filter((value) => value < pivot);
        const same = pool.length - above.length - below.length;
        if (rank <= above.length) pool = above;
        else if (rank > above.length + same) { rank -= above.length + same; pool = below; }
        else return rows;
        rows.push([String(pivot), pool.length, rank]);
      }
    },
  },

  example: {
    steps: [
      { goal: "Keep the values still in play and the rank still wanted", code: "function kthLargest(values, k) {\n  let pool = values;\n  let rank = k;\n  while (true) {" },
      { goal: "Split them around one of them", code: "    const pivot = pool[pool.length >> 1];\n    const above = pool.filter((value) => value > pivot);\n    const below = pool.filter((value) => value < pivot);\n    const same = pool.length - above.length - below.length;" },
      { goal: "Keep only the side that holds the rank", code: "    if (rank <= above.length) {\n      pool = above;\n    } else if (rank > above.length + same) {\n      rank -= above.length + same;\n      pool = below;" },
      { goal: "Otherwise the pivot is the answer", code: "    } else {\n      return pivot;\n    }\n  }\n}" },
    ],
    cost: "Each pass looks at the values still in play and throws part of them away. With a reasonable pivot the total is a few passes over the list, against a full sort.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "      rank -= above.length;", instead: "      rank -= above.length + same;" },
      { wrong: "    if (rank < above.length) {", instead: "    if (rank <= above.length) {" },
    ],
  },

  write: {
    starter: "function kthLargest(values, k) {\n  // Return the k-th largest value. k is 1 for the largest.\n  // Equal values each take a place. k is never more than the length.\n  return 0;\n}\n",
    tests: [
      { name: "the second largest", call: 'kthLargest', args: [[5, 1, 9, 3], 2], expected: 5 },
      { name: "the largest", call: 'kthLargest', args: [[2, 8, 4], 1], expected: 8 },
      { name: "the smallest, when k is the length", call: 'kthLargest', args: [[7, 3, 5], 3], expected: 3 },
      { name: "equal values each take a place", call: 'kthLargest', args: [[4, 4, 9, 4], 2], expected: 4 },
      { name: "one value", call: 'kthLargest', args: [[6], 1], expected: 6 },
      { name: "below zero", call: 'kthLargest', args: [[-2, -9, -5], 2], expected: -5 },
      { name: "a repeated value in the middle", call: 'kthLargest', args: [[9, 4, 4, 4, 1], 3], expected: 4 },
      { name: "200,000 sorted values, in time", call: 'kthLargest', args: [rising(200_000), 3], expected: 199_997 },
      { name: "200,000 equal values, in time", call: 'kthLargest', args: [Array(200_000).fill(3), 100_000], expected: 3 },
    ],
  },

  twist: {
    fn: "closest",
    prompt: "Write closest(points, k): the k points nearest to 0,0, nearest first. A point is a pair of numbers, and no two are equally far.",
    starter: "function closest(points, k) {\n  // The k points nearest to 0,0, nearest first.\n  return [];\n}\n",
    driver: '',
    solution: [
      "function closest(points, k) {",
      "  const far = ([x, y]) => x * x + y * y;",
      "  return [...points].sort((a, b) => far(a) - far(b)).slice(0, k);",
      "}",
    ].join('\n'),
    tests: [
      { name: "two of three", call: 'closest', args: [[[3, 3], [1, 0], [2, 1]], 2], expected: [[1, 0], [2, 1]] },
      { name: "one", call: 'closest', args: [[[-5, 0], [0, 4]], 1], expected: [[0, 4]] },
      { name: "all of them", call: 'closest', args: [[[2, 0], [0, 1]], 2], expected: [[0, 1], [2, 0]] },
      { name: "none asked for", call: 'closest', args: [[[1, 1]], 0], expected: [] },
    ],
  },

  uses: "The same split gives a median, a percentile, the nearest few of anything and the cut-off for a top list.",
};
