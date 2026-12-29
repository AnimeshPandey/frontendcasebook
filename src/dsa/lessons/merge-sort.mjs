// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const reversed = (count) => Array.from({ length: count }, (_, i) => count - i);
const ids = (count) => Array.from({ length: count }, (_, i) => `id${i}`);

export default {
  slug: "merge-sort",
  fn: "outOfOrder",
  title: "Merge sort: count what is out of order",
  summary: "Sort each half, then merge them, and learn something about every pair on the way.",

  workBug: {
    story: "A team compared a new search ranking with the old one by counting the pairs of results that had changed order. It checked every pair. On one page of results it was instant. Over the whole catalogue the nightly job was still running in the morning.",
    code: [
      "function outOfOrder(ranks) {",
      "  let pairs = 0;",
      "  for (let i = 0; i < ranks.length; i += 1) {",
      "    for (let j = i + 1; j < ranks.length; j += 1) {",
      "      if (ranks[i] > ranks[j]) pairs += 1;",
      "    }",
      "  }",
      "  return pairs;",
      "}",
    ].join('\n'),
    why: "Ten times as many results make about a hundred times as many pairs.",
  },

  predict: {
    question: "This version checks each item against the one before it. The old ranks, in the new order, are 4, 1, 2 and 3. What does it count?",
    code: [
      "function outOfOrder(ranks) {",
      "  let pairs = 0;",
      "  for (let i = 1; i < ranks.length; i += 1) {",
      "    if (ranks[i - 1] > ranks[i]) pairs += 1;",
      "  }",
      "  return pairs;",
      "}",
    ].join('\n'),
    args: [[4, 1, 2, 3]],
    options: ["1", "3", "4"],
    answer: "1",
    hint: "Which items is the 4 compared with?",
    because: "Only neighbours are compared, so 4 counts against 1 and not against 2 or 3. It moved ahead of three items, so three pairs changed order.",
  },

  trace: {
    legend: "Merging 2, 5, 8 with 1, 6, 7, the next value taken is {}",
    columns: ["Value taken", "Left values waiting", "Pairs counted"],
    asks: ["Left values still waiting", "Pairs counted so far"],
    words: ["the number waiting", "the pair count"],
    done: "That is the whole merge. Five pairs cross from the left half to the right half.",
    rows: [["1 from the right", 3, 3], ["2 from the left", 2, 3], ["5 from the left", 1, 3], ["6 from the right", 1, 4], ["7 from the right", 1, 5], ["8 from the left", 0, 5]],
    run: () => {
      const left = [2, 5, 8];
      const right = [1, 6, 7];
      let i = 0;
      let j = 0;
      let pairs = 0;
      const rows = [];
      while (i < left.length || j < right.length) {
        if (j >= right.length || (i < left.length && left[i] <= right[j])) {
          i += 1;
          rows.push([`${left[i - 1]} from the left`, left.length - i, pairs]);
        } else {
          j += 1;
          pairs += left.length - i;
          rows.push([`${right[j - 1]} from the right`, left.length - i, pairs]);
        }
      }
      return rows;
    },
  },

  example: {
    steps: [
      { goal: "Sort each half by the same method", code: "function outOfOrder(ranks) {\n  let pairs = 0;\n  const sort = (list) => {\n    if (list.length < 2) return list;\n    const middle = list.length >> 1;\n    const left = sort(list.slice(0, middle));\n    const right = sort(list.slice(middle));" },
      { goal: "Merge, and count when a right value jumps the queue", code: "    const merged = [];\n    let i = 0;\n    let j = 0;\n    while (i < left.length && j < right.length) {\n      if (left[i] <= right[j]) {\n        merged.push(left[i]);\n        i += 1;\n      } else {\n        merged.push(right[j]);\n        j += 1;\n        pairs += left.length - i;\n      }\n    }" },
      { goal: "Add what is left over", code: "    return merged.concat(left.slice(i), right.slice(j));\n  };\n  sort(ranks);\n  return pairs;\n}" },
    ],
    cost: "The list halves until single items remain, and each level of merging reads every item once.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "      if (left[i] < right[j]) {", instead: "      if (left[i] <= right[j]) {" },
      { wrong: "        pairs += 1;", instead: "        pairs += left.length - i;" },
    ],
  },

  write: {
    starter: "function outOfOrder(ranks) {\n  // Count the pairs where an earlier number is larger than a later one.\n  return 0;\n}\n",
    tests: [
      { name: "one item moved far", call: 'outOfOrder', args: [[4, 1, 2, 3]], expected: 3 },
      { name: "already in order", call: 'outOfOrder', args: [[1, 2, 3]], expected: 0 },
      { name: "fully reversed", call: 'outOfOrder', args: [[5, 4, 3, 2, 1]], expected: 10 },
      { name: "equal values are not a pair", call: 'outOfOrder', args: [[2, 2, 1]], expected: 2 },
      { name: "nothing", call: 'outOfOrder', args: [[]], expected: 0 },
      { name: "below zero", call: 'outOfOrder', args: [[3, -1, 2]], expected: 2 },
      { name: "300,000 reversed, in time", call: 'outOfOrder', args: [reversed(300_000)], expected: 44_999_850_000 },
    ],
  },

  twist: {
    fn: "swappedPairs",
    prompt: "Write swappedPairs(before, after): both list the same result ids, without repeats. Return how many pairs of results are in the opposite order in after.",
    starter: "function swappedPairs(before, after) {\n  // Both lists hold the same ids, without repeats.\n  // Return how many pairs are in the opposite order in \"after\".\n  return 0;\n}\n",
    driver: '',
    solution: [
      "function swappedPairs(before, after) {",
      "  const place = new Map(before.map((id, i) => [id, i]));",
      "  let pairs = 0;",
      "  const sort = (list) => {",
      "    if (list.length < 2) return list;",
      "    const middle = list.length >> 1;",
      "    const left = sort(list.slice(0, middle));",
      "    const right = sort(list.slice(middle));",
      "    const merged = [];",
      "    let i = 0;",
      "    let j = 0;",
      "    while (i < left.length && j < right.length) {",
      "      if (left[i] < right[j]) {",
      "        merged.push(left[i++]);",
      "      } else {",
      "        merged.push(right[j++]);",
      "        pairs += left.length - i;",
      "      }",
      "    }",
      "    return merged.concat(left.slice(i), right.slice(j));",
      "  };",
      "  sort(after.map((id) => place.get(id)));",
      "  return pairs;",
      "}",
    ].join('\n'),
    tests: [
      { name: "nothing moved", call: 'swappedPairs', args: [['a', 'b', 'c'], ['a', 'b', 'c']], expected: 0 },
      { name: "the last one jumps to the front", call: 'swappedPairs', args: [['a', 'b', 'c'], ['c', 'a', 'b']], expected: 2 },
      { name: "turned round", call: 'swappedPairs', args: [['a', 'b', 'c', 'd'], ['d', 'c', 'b', 'a']], expected: 6 },
      { name: "two swap", call: 'swappedPairs', args: [['b', 'a'], ['a', 'b']], expected: 1 },
      { name: "empty", call: 'swappedPairs', args: [[], []], expected: 0 },
      { name: "300,000 results turned round, in time", call: 'swappedPairs', args: [ids(300_000), ids(300_000).reverse()], expected: 44_999_850_000 },
    ],
  },

  uses: "Merging sorted runs also sorts files too big for memory and joins two ordered feeds.",
};
