// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const falling = (count) => Array.from({ length: count }, (_, i) => count - i);
const rising = (count) => Array.from({ length: count }, (_, i) => i + 1);
const zeros = (count) => Array(count).fill(0);

export default {
  slug: 'monotonic-stack',
  fn: 'waitForSlower',
  title: 'Monotonic stack: find the next larger one',
  summary: 'Answer "when does something bigger come next?" for every item in one pass.',

  workBug: {
    story: 'A performance panel showed, for each request, how many requests later a slower one arrived. For every row it read forward until it found one. A trace where things kept getting faster made the panel hang.',
    code: [
      'function waitForSlower(times) {',
      '  return times.map((time, i) => {',
      '    for (let j = i + 1; j < times.length; j += 1) {',
      '      if (times[j] > time) return j - i;',
      '    }',
      '    return 0;',
      '  });',
      '}',
    ].join('\n'),
    why: 'When no slower request follows, it reads to the end of the list, and it does that again for the next row.',
  },

  predict: {
    question: 'This version answers at most one waiting request each time. What does it return for 5, 3, 4, 6?',
    code: [
      'function waitForSlower(times) {',
      '  const wait = new Array(times.length).fill(0);',
      '  const open = [];',
      '  for (let i = 0; i < times.length; i += 1) {',
      '    if (open.length && times[open[open.length - 1]] < times[i]) {',
      '      const j = open.pop();',
      '      wait[j] = i - j;',
      '    }',
      '    open.push(i);',
      '  }',
      '  return wait;',
      '}',
    ].join('\n'),
    args: [[5, 3, 4, 6]],
    options: ['[3,1,1,0]', '[0,1,1,0]', '[1,1,1,0]'],
    answer: '[0,1,1,0]',
    hint: 'When 6 arrives, how many earlier requests are still waiting for something slower?',
    because: 'The 6 is slower than both the 4 and the 5, but only the 4 is answered. It takes a while, not an if: keep answering as long as the one on top is smaller.',
  },

  // Each row: the time that arrived, then how many still wait and how many it answered.
  trace: {
    legend: 'The next request takes {}',
    columns: ['Next time', 'Still waiting', 'Answered by this one'],
    asks: ['Still waiting, with this one', 'Answered by this one'],
    words: ['the number waiting', 'the number answered'],
    done: 'That is the whole trace. Each request was added once and taken off at most once.',
    rows: [[50, 1, 0], [30, 2, 0], [40, 2, 1], [20, 3, 0], [60, 1, 3], [10, 2, 0]],
    run: () => {
      const open = [];
      return [50, 30, 40, 20, 60, 10].map((time) => {
        let answered = 0;
        while (open.length && open[open.length - 1] < time) { open.pop(); answered += 1; }
        open.push(time);
        return [time, open.length, answered];
      });
    },
  },

  example: {
    steps: [
      { goal: 'Every answer starts as none, and nothing is waiting', code: 'function waitForSlower(times) {\n  const wait = new Array(times.length).fill(0);\n  const open = [];' },
      { goal: 'A new time answers every smaller one that is waiting', code: '  for (let i = 0; i < times.length; i += 1) {\n    while (open.length && times[open[open.length - 1]] < times[i]) {\n      const j = open.pop();\n      wait[j] = i - j;\n    }' },
      { goal: 'Then it waits in turn', code: '    open.push(i);\n  }\n  return wait;\n}' },
    ],
    cost: 'Each index is pushed once and popped at most once, so the inner loop adds up to no more than the length.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    while (open.length && times[open[open.length - 1]] > times[i]) {', instead: '    while (open.length && times[open[open.length - 1]] < times[i]) {' },
      { wrong: '      wait[i] = i - j;', instead: '      wait[j] = i - j;' },
    ],
  },

  write: {
    starter: 'function waitForSlower(times) {\n  // For each time, return how many places later the next larger one is, or 0 if none follows.\n  return [];\n}\n',
    tests: [
      { name: 'two answered at once', call: 'waitForSlower', args: [[5, 3, 4, 6]], expected: [3, 1, 1, 0] },
      { name: 'getting slower', call: 'waitForSlower', args: [[1, 2, 3]], expected: [1, 1, 0] },
      { name: 'getting faster', call: 'waitForSlower', args: [[3, 2, 1]], expected: [0, 0, 0] },
      { name: 'equal is not slower', call: 'waitForSlower', args: [[4, 4, 5]], expected: [2, 1, 0] },
      { name: 'no requests', call: 'waitForSlower', args: [[]], expected: [] },
      { name: '200,000 requests getting faster, in time', call: 'waitForSlower', args: [falling(200_000)], expected: zeros(200_000) },
    ],
  },

  twist: {
    fn: 'spans',
    prompt: 'Write spans(values): for each one, how many in a row, ending with it, are no larger than it.',
    starter: 'function spans(values) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function spans(values) {',
      '  const higher = [];',
      '  return values.map((value, i) => {',
      '    while (higher.length && values[higher[higher.length - 1]] <= value) higher.pop();',
      '    const span = higher.length ? i - higher[higher.length - 1] : i + 1;',
      '    higher.push(i);',
      '    return span;',
      '  });',
      '}',
    ].join('\n'),
    tests: [
      { name: 'a dip and a recovery', call: 'spans', args: [[100, 80, 60, 70, 60, 75, 85]], expected: [1, 1, 1, 2, 1, 4, 6] },
      { name: 'equal ones count', call: 'spans', args: [[3, 3, 3]], expected: [1, 2, 3] },
      { name: 'no values', call: 'spans', args: [[]], expected: [] },
      { name: '200,000 rising values, in time', call: 'spans', args: [rising(200_000)], expected: rising(200_000) },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'largestBlock',
    prompt: 'heights are the heights of bars that stand side by side, each 1 wide. Return the area of the largest rectangle that fits inside the bars. There can be 200,000 bars.',
    starter: 'function largestBlock(heights) {\n  \n}\n',
    solution: [
      'function largestBlock(heights) {',
      '  const open = []; // bars whose right edge is not known yet, with rising heights',
      '  let best = 0;',
      '  for (let i = 0; i <= heights.length; i += 1) {',
      '    const height = i === heights.length ? 0 : heights[i];',
      '    while (open.length && heights[open.at(-1)] >= height) {',
      '      const tall = heights[open.pop()];',
      '      const from = open.length ? open.at(-1) + 1 : 0;',
      '      best = Math.max(best, tall * (i - from));',
      '    }',
      '    open.push(i);',
      '  }',
      '  return best;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'no bars', call: 'largestBlock', args: [[]], expected: 0 },
      { name: 'one bar', call: 'largestBlock', args: [[5]], expected: 5 },
      { name: 'two tall bars in the middle', call: 'largestBlock', args: [[2, 1, 5, 6, 2, 3]], expected: 10 },
      { name: 'all the same', call: 'largestBlock', args: [[3, 3, 3]], expected: 9 },
      { name: 'a gap', call: 'largestBlock', args: [[6, 0, 6]], expected: 6 },
      { name: 'a staircase', call: 'largestBlock', args: [[1, 2, 3, 4, 5]], expected: 9 },
      { name: '200,000 bars, in time', call: 'largestBlock', args: [Array.from({ length: 200_000 }, (_, i) => i + 1)], expected: 10_000_100_000 },
    ],
  },

  uses: 'The same stack finds the next larger value, how long a peak has stood and the widest bar under a chart.',
};
