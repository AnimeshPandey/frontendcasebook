// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const items = (count) => Array.from({ length: count }, (_, i) => i);
// The random numbers are handed in, so that a run can be checked. This gives the same ones each time.
const draws = (count) => {
  let seed = 1;
  return Array.from({ length: count }, () => (seed = (seed * 48271) % 2147483647) / 2147483647);
};
const sample = (list, k, random) => {
  const kept = list.slice(0, k);
  for (let i = k; i < list.length; i += 1) {
    const j = Math.floor(random[i] * (i + 1));
    if (j < k) kept[j] = list[i];
  }
  return kept;
};

export default {
  slug: "reservoir-sampling",
  fn: "sample",
  title: "Reservoir sampling: a fair sample of a stream you cannot keep",
  summary: "Keep k items, and let each new one replace one of them with a chance that shrinks as the stream grows.",

  workBug: {
    story: "A service kept a sample of 20,000 request traces from each hour for debugging. It treated the sample as state that must not be changed in place, and built a new copy of it for every request, whether or not anything changed. On a busy hour, choosing the sample took longer than serving the requests.",
    code: [
      "function sample(items, k, draws) {",
      "  let kept = items.slice(0, k);",
      "  for (let i = k; i < items.length; i += 1) {",
      "    const j = Math.floor(draws[i] * (i + 1));",
      "    kept = kept.map((old, at) => (at === j ? items[i] : old));",
      "  }",
      "  return kept;",
      "}",
    ].join('\n'),
    why: "The choice is right, but each request costs as much work as the sample is large.",
  },

  predict: {
    question: "This version replaces a random one of the 2 kept items every time. The items are 1, 2, 3 and 4, and each random number is 0.9. What does it return?",
    code: [
      "function sample(items, k, draws) {",
      "  const kept = items.slice(0, k);",
      "  for (let i = k; i < items.length; i += 1) {",
      "    kept[Math.floor(draws[i] * k)] = items[i];",
      "  }",
      "  return kept;",
      "}",
    ].join('\n'),
    args: [[1, 2, 3, 4], 2, [0.9, 0.9, 0.9, 0.9]],
    options: ["[1,2]", "[1,4]", "[3,4]"],
    answer: "[1,4]",
    hint: "Does a later item ever fail to get in?",
    because: "Every new item gets in, so early items are pushed out far more often than late ones. A new item must get in only sometimes, and less often as the stream grows.",
  },

  trace: {
    legend: "Item {} arrives",
    columns: ["Item", "Place drawn", "Kept"],
    asks: ["Place drawn", "Kept, first place first"],
    words: ["the place", "the kept items"],
    done: "That is the whole trace, with two places kept. A place of 2 or more means the item is let go.",
    rows: [["c", 0, "c b"], ["d", 3, "c b"], ["e", 1, "c e"], ["f", 4, "c e"]],
    run: () => {
      const stream = ['a', 'b', 'c', 'd', 'e', 'f'];
      const random = [0, 0, 0.1, 0.9, 0.3, 0.8];
      const kept = stream.slice(0, 2);
      return stream.slice(2).map((item, n) => {
        const i = n + 2;
        const j = Math.floor(random[i] * (i + 1));
        if (j < 2) kept[j] = item;
        return [item, j, kept.join(' ')];
      });
    },
  },

  example: {
    steps: [
      { goal: "Start with the first k items", code: "function sample(items, k, draws) {\n  const kept = items.slice(0, k);" },
      { goal: "For each later item, draw a place among all seen so far", code: "  for (let i = k; i < items.length; i += 1) {\n    const j = Math.floor(draws[i] * (i + 1));" },
      { goal: "Keep it only if the place is one of the k", code: "    if (j < k) kept[j] = items[i];\n  }\n  return kept;\n}" },
    ],
    cost: "One pass, one draw for each item, and memory for k items however long the stream is.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "    const j = Math.floor(draws[i] * k);", instead: "    const j = Math.floor(draws[i] * (i + 1));" },
      { wrong: "    if (j <= k) kept[j] = items[i];", instead: "    if (j < k) kept[j] = items[i];" },
    ],
  },

  write: {
    starter: "function sample(items, k, draws) {\n  // Return k items, each with the same chance, reading \"items\" once.\n  // draws[i] is a random number from 0 up to 1 for the item at position i.\n  // With fewer than k items, return them all.\n  // For item i, after the first k: the place is Math.floor(draws[i] * (i + 1)).\n  // If the place is less than k, the item takes that place. Otherwise let it go.\n  return [];\n}\n",
    tests: [
      { name: "fewer items than places", call: 'sample', args: [[1, 2], 5, draws(2)], expected: [1, 2] },
      { name: "nothing is replaced", call: 'sample', args: [[1, 2, 3, 4], 2, [0, 0, 0.9, 0.9]], expected: [1, 2] },
      { name: "one place is replaced", call: 'sample', args: [[1, 2, 3], 2, [0, 0, 0.4]], expected: [1, 3] },
      { name: "no items", call: 'sample', args: [[], 3, []], expected: [] },
      { name: "ten items, three kept", call: 'sample', args: [items(10), 3, draws(10)], expected: sample(items(10), 3, draws(10)) },
      { name: "a thousand items, ten kept", call: 'sample', args: [items(1000), 10, draws(1000)], expected: sample(items(1000), 10, draws(1000)) },
      { name: "200,000 items, 20,000 kept, in time", call: 'sample', args: [items(200_000), 20_000, draws(200_000)], expected: sample(items(200_000), 20_000, draws(200_000)) },
    ],
  },

  twist: {
    fn: "pickWeighted",
    prompt: "Write pickWeighted(weights, draw): choose one position with a chance in proportion to its weight. draw is a number from 0 up to 1. Walk the weights in order, and return the first position where the running total is more than draw times the total.",
    starter: "function pickWeighted(weights, draw) {\n  // The position chosen, or -1 when there are no weights.\n  return -1;\n}\n",
    driver: '',
    solution: [
      "function pickWeighted(weights, draw) {",
      "  const target = draw * weights.reduce((sum, weight) => sum + weight, 0);",
      "  let running = 0;",
      "  return weights.findIndex((weight) => {",
      "    running += weight;",
      "    return running > target;",
      "  });",
      "}",
    ].join('\n'),
    tests: [
      { name: "the first share", call: 'pickWeighted', args: [[1, 3], 0.2], expected: 0 },
      { name: "the second share", call: 'pickWeighted', args: [[1, 3], 0.25], expected: 1 },
      { name: "a zero weight is never chosen", call: 'pickWeighted', args: [[0, 5], 0], expected: 1 },
      { name: "no weights", call: 'pickWeighted', args: [[], 0.5], expected: -1 },
    ],
  },

  uses: "The same rule samples traces, log lines and rows for review, and keeps a fair set of examples from traffic for testing a model.",
};
