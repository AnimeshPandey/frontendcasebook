// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const falling = (count) => Array.from({ length: count }, (_, i) => count - i);
const rising = (count) => Array.from({ length: count }, (_, i) => i);

export default {
  slug: "deque",
  fn: "windowMax",
  title: "Deque: the largest value in every window",
  summary: "Keep only the values that can still be the largest, and drop them from both ends.",

  workBug: {
    story: "A monitoring page drew, for each point on a latency chart, the slowest request among the last samples. It looked through the whole window again for every point. With a short window it was instant. With a long one the tab stopped responding.",
    code: [
      "function windowMax(values, size) {",
      "  const out = [];",
      "  for (let start = 0; start + size <= values.length; start += 1) {",
      "    let best = -Infinity;",
      "    for (let i = start; i < start + size; i += 1) best = Math.max(best, values[i]);",
      "    out.push(best);",
      "  }",
      "  return out;",
      "}",
    ].join('\n'),
    why: "Each point reads the whole window again, so the work is the number of points times the window.",
  },

  predict: {
    question: "This version keeps one running best. The values are 9, 4, 3 and 5, and the window holds two. What does it return?",
    code: [
      "function windowMax(values, size) {",
      "  const out = [];",
      "  let best = -Infinity;",
      "  for (let i = 0; i < values.length; i += 1) {",
      "    best = Math.max(best, values[i]);",
      "    if (i >= size - 1) out.push(best);",
      "  }",
      "  return out;",
      "}",
    ].join('\n'),
    args: [[9, 4, 3, 5], 2],
    options: ["[9,4,5]", "[9,9,9]", "[9,5,5]"],
    answer: "[9,9,9]",
    hint: "When does best ever go down?",
    because: "Nothing removes the 9 after it leaves the window. The code has to know where each candidate is, and which one is next when the leader leaves.",
  },

  trace: {
    legend: "The next value is {}",
    columns: ["Next value", "Positions kept", "Value at the front"],
    asks: ["Positions kept", "Value at the front"],
    words: ["the number kept", "the front value"],
    done: "That is the whole trace. Each position joined the queue once and left it at most once.",
    rows: [["5", 1, 5], ["3", 2, 5], ["4", 2, 5], ["2", 2, 4], ["1", 3, 4], ["6", 1, 6]],
    run: () => {
      const values = [5, 3, 4, 2, 1, 6];
      const queue = [];
      return values.map((value, i) => {
        while (queue.length && values[queue.at(-1)] <= value) queue.pop();
        queue.push(i);
        if (queue[0] <= i - 3) queue.shift();
        return [String(value), queue.length, values[queue[0]]];
      });
    },
  },

  example: {
    steps: [
      { goal: "Keep positions that could still be the largest, biggest first", code: "function windowMax(values, size) {\n  const out = [];\n  const queue = [];\n  let head = 0;" },
      { goal: "A new value makes every smaller one before it useless", code: "  for (let i = 0; i < values.length; i += 1) {\n    while (queue.length > head && values[queue[queue.length - 1]] <= values[i]) queue.pop();\n    queue.push(i);" },
      { goal: "Drop the front once it has left the window", code: "    if (queue[head] <= i - size) head += 1;" },
      { goal: "The front is the answer for each full window", code: "    if (i >= size - 1) out.push(values[queue[head]]);\n  }\n  return out;\n}" },
    ],
    cost: "Each position is added once and removed at most once, so the work grows with the number of values, whatever the window.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "    if (queue[head] < i - size) head += 1;", instead: "    if (queue[head] <= i - size) head += 1;" },
      { wrong: "    queue.push(values[i]);", instead: "    queue.push(i);" },
    ],
  },

  write: {
    starter: "function windowMax(values, size) {\n  // Return the largest value of each full window of \"size\" items, left to right.\n  // size is at least 1. A list shorter than size gives an empty result.\n  return [];\n}\n",
    tests: [
      { name: "a falling run, then a rise", call: 'windowMax', args: [[9, 4, 3, 5], 2], expected: [9, 4, 5] },
      { name: "the largest leaves", call: 'windowMax', args: [[5, 3, 4, 2, 1], 3], expected: [5, 4, 4] },
      { name: "a window of one", call: 'windowMax', args: [[2, 7, 1], 1], expected: [2, 7, 1] },
      { name: "a window as long as the list", call: 'windowMax', args: [[1, 3, 2], 3], expected: [3] },
      { name: "equal values", call: 'windowMax', args: [[4, 4, 4, 1, 1], 2], expected: [4, 4, 4, 1] },
      { name: "a window longer than the list", call: 'windowMax', args: [[1, 2], 3], expected: [] },
      { name: "all below zero", call: 'windowMax', args: [[-3, -1, -2], 2], expected: [-1, -1] },
      { name: "300,000 falling values, window 150,000, in time", call: 'windowMax', args: [falling(300_000), 150_000], expected: falling(300_000).slice(0, 150_001) },
    ],
  },

  twist: {
    fn: "longestWithin",
    prompt: "Write longestWithin(readings, limit): the length of the longest unbroken run in which the highest and lowest reading differ by at most limit.",
    starter: "function longestWithin(readings, limit) {\n  // The longest unbroken run whose highest and lowest differ by at most limit.\n  // Return its length, or 0 when there are no readings.\n  return 0;\n}\n",
    driver: '',
    solution: [
      "function longestWithin(readings, limit) {",
      "  const high = [];",
      "  const low = [];",
      "  let start = 0;",
      "  let best = 0;",
      "  for (let end = 0; end < readings.length; end += 1) {",
      "    while (high.length && readings[high[high.length - 1]] <= readings[end]) high.pop();",
      "    while (low.length && readings[low[low.length - 1]] >= readings[end]) low.pop();",
      "    high.push(end);",
      "    low.push(end);",
      "    while (readings[high[0]] - readings[low[0]] > limit) {",
      "      start += 1;",
      "      if (high[0] < start) high.shift();",
      "      if (low[0] < start) low.shift();",
      "    }",
      "    best = Math.max(best, end - start + 1);",
      "  }",
      "  return best;",
      "}",
    ].join('\n'),
    tests: [
      { name: "a jump ends a run", call: 'longestWithin', args: [[9, 3, 5, 8], 4], expected: 2 },
      { name: "a run that grows", call: 'longestWithin', args: [[12, 3, 4, 6, 9, 4], 5], expected: 4 },
      { name: "only equal values", call: 'longestWithin', args: [[6, 2, 2, 2, 6, 6], 0], expected: 3 },
      { name: "one reading", call: 'longestWithin', args: [[5], 0], expected: 1 },
      { name: "no readings", call: 'longestWithin', args: [[], 3], expected: 0 },
      { name: "100,000 rising readings, in time", call: 'longestWithin', args: [rising(100_000), 50_000], expected: 50_001 },
    ],
  },

  uses: "The same queue gives a rolling maximum on a chart, a peak over the last minute, and the next step of some dynamic programs.",
};
