// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const lines = (count) => Array.from({ length: count }, (_, i) => i);

export default {
  slug: "ring-buffer",
  fn: "lastLines",
  title: "Ring buffer: keep the last few, in fixed memory",
  summary: "Write into the same slots round and round, so old entries are overwritten and nothing moves.",

  workBug: {
    story: "A service kept its last hundred thousand log lines in memory to attach to crash reports. Each new line was added to an array, and the oldest was removed from the front. Under load the process spent its time moving those entries along, once for every line written.",
    code: [
      "function lastLines(lines, size) {",
      "  const kept = [];",
      "  for (const line of lines) {",
      "    kept.push(line);",
      "    if (kept.length > size) kept.shift();",
      "  }",
      "  return kept;",
      "}",
    ].join('\n'),
    why: "Removing from the front of an array can move every entry after it, once for each new line.",
  },

  predict: {
    question: "This version returns the slots as they are. It keeps the last 3 of the lines 1, 2, 3, 4 and 5. What does it return?",
    code: [
      "function lastLines(lines, size) {",
      "  const slots = [];",
      "  for (let i = 0; i < lines.length; i += 1) slots[i % size] = lines[i];",
      "  return slots;",
      "}",
    ].join('\n'),
    args: [[1, 2, 3, 4, 5], 3],
    options: ["[3,4,5]", "[4,5,3]", "[1,4,5]"],
    answer: "[4,5,3]",
    hint: "Which slot does the fourth line go into?",
    because: "Lines 4 and 5 overwrite slots 0 and 1, so the oldest kept line is in slot 2. Reading must start there.",
  },

  trace: {
    legend: "Line {} arrives",
    columns: ["Line", "Slot written", "Oldest line kept"],
    asks: ["Slot written", "Oldest line kept"],
    words: ["the slot", "the oldest line"],
    done: "That is the whole trace, with three slots numbered 0 to 2.",
    rows: [["1", 0, 1], ["2", 1, 1], ["3", 2, 1], ["4", 0, 2], ["5", 1, 3], ["6", 2, 4], ["7", 0, 5]],
    run: () => {
      const size = 3;
      return [1, 2, 3, 4, 5, 6, 7].map((line, i) => [String(line), i % size, Math.max(1, line - size + 1)]);
    },
  },

  example: {
    steps: [
      { goal: "Make a fixed number of slots and count what has been written", code: "function lastLines(lines, size) {\n  const slots = new Array(size);\n  let written = 0;" },
      { goal: "Write each line over the oldest slot", code: "  for (const line of lines) {\n    slots[written % size] = line;\n    written += 1;\n  }" },
      { goal: "Work out how many are held and where the oldest is", code: "  const held = Math.min(written, size);\n  const start = written - held;" },
      { goal: "Read from the oldest, going round", code: "  return Array.from({ length: held }, (_, i) => slots[(start + i) % size]);\n}" },
    ],
    cost: "Each line is one write, whatever the size, and the memory never grows past the number of slots.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "  const start = written % size;", instead: "  const start = written - held;" },
      { wrong: "  const held = size;", instead: "  const held = Math.min(written, size);" },
    ],
  },

  write: {
    starter: "function lastLines(lines, size) {\n  // Return the last \"size\" lines, oldest first, keeping no more than that in memory.\n  // size is at least 1.\n  return [];\n}\n",
    tests: [
      { name: "more lines than slots", call: 'lastLines', args: [["a", "b", "c", "d", "e"], 3], expected: ["c", "d", "e"] },
      { name: "fewer lines than slots", call: 'lastLines', args: [["a", "b"], 4], expected: ["a", "b"] },
      { name: "exactly full", call: 'lastLines', args: [["a", "b", "c"], 3], expected: ["a", "b", "c"] },
      { name: "no lines", call: 'lastLines', args: [[], 2], expected: [] },
      { name: "one slot", call: 'lastLines', args: [["a", "b", "c"], 1], expected: ["c"] },
      { name: "round more than twice", call: 'lastLines', args: [[1, 2, 3, 4, 5, 6, 7], 3], expected: [5, 6, 7] },
      { name: "500,000 lines, 100,000 kept, in time", call: 'lastLines', args: [lines(500_000), 100_000], expected: lines(500_000).slice(400_000) },
    ],
  },

  twist: {
    fn: "run",
    prompt: "Write run(size, actions): a queue with a fixed capacity. An action is [\"add\", value] or [\"take\"]. Adding to a full queue answers false and drops the value. Taking from an empty queue answers null.",
    starter: "function run(size, actions) {\n  // Answer each action in turn: true or false for add, a value or null for take.\n  return [];\n}\n",
    driver: '',
    solution: [
      "function run(size, actions) {",
      "  const slots = new Array(size);",
      "  let head = 0;",
      "  let held = 0;",
      "  return actions.map(([what, value]) => {",
      "    if (what === 'add') {",
      "      if (held === size) return false;",
      "      slots[(head + held) % size] = value;",
      "      held += 1;",
      "      return true;",
      "    }",
      "    if (held === 0) return null;",
      "    const oldest = slots[head];",
      "    head = (head + 1) % size;",
      "    held -= 1;",
      "    return oldest;",
      "  });",
      "}",
    ].join('\n'),
    tests: [
      { name: "first in, first out", call: 'run', args: [2, [["add", 1], ["add", 2], ["take"], ["take"]]], expected: [true, true, 1, 2] },
      { name: "full", call: 'run', args: [1, [["add", 1], ["add", 2], ["take"]]], expected: [true, false, 1] },
      { name: "empty", call: 'run', args: [2, [["take"]]], expected: [null] },
      { name: "round the end", call: 'run', args: [2, [["add", 1], ["add", 2], ["take"], ["add", 3], ["take"], ["take"]]], expected: [true, true, 1, true, 2, 3] },
    ],
  },

  uses: "The same slots make a bounded queue between a fast producer and a slow consumer, a recent history for crash reports, and a sliding log for rate limits.",
};
