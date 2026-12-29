// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const apart = (count) => Array.from({ length: count }, (_, i) => [i * 2, i * 2 + 1]);

export default {
  slug: 'greedy',
  fn: 'mostBookings',
  title: 'Greedy: when the obvious choice is safe',
  summary: 'Take the best looking choice and never go back, but only when you can say why that is safe.',

  workBug: {
    story: 'A booking page for a shared test phone accepted as many requests as could fit. It tried every combination of accept and refuse. It was quick in the demo, and on a busy release week the page stopped responding.',
    code: [
      'function mostBookings(requests) {',
      '  const sorted = [...requests].sort((a, b) => a[0] - b[0]);',
      '  const best = (i, free) => {',
      '    if (i === sorted.length) return 0;',
      '    const [start, end] = sorted[i];',
      '    const skip = best(i + 1, free);',
      '    return start >= free ? Math.max(skip, 1 + best(i + 1, end)) : skip;',
      '  };',
      '  return best(0, -Infinity);',
      '}',
    ].join('\n'),
    why: 'Every request can double the number of combinations, so sixty requests are far too many.',
  },

  predict: {
    question: 'This version takes requests in the order they start. The requests are 1 to 10, 2 to 3 and 4 to 5. How many does it accept?',
    code: [
      'function mostBookings(requests) {',
      '  const byStart = [...requests].sort((a, b) => a[0] - b[0]);',
      '  let taken = 0;',
      '  let free = 0;',
      '  for (const [start, end] of byStart) {',
      '    if (start >= free) {',
      '      taken += 1;',
      '      free = end;',
      '    }',
      '  }',
      '  return taken;',
      '}',
    ].join('\n'),
    args: [[[1, 10], [2, 3], [4, 5]]],
    options: ['1', '2', '3'],
    answer: '1',
    hint: 'Which request does it take first, and until when is the phone then busy?',
    because: 'The long request starts first and blocks both short ones, which together were worth two. Take requests in the order they end.',
  },

  // Each row: the request, then how many are taken and when the phone is free.
  trace: {
    legend: 'The next request, in order of end time, is {}',
    columns: ['Next request', 'Taken', 'Free from'],
    asks: ['Requests taken so far', 'The phone is free from'],
    words: ['the number taken', 'the free time'],
    done: 'That is the whole trace. Three requests fit, and no other choice fits four.',
    rows: [['1 to 3', 1, 3], ['2 to 5', 1, 3], ['4 to 7', 2, 7], ['6 to 9', 2, 7], ['8 to 10', 3, 10]],
    run: () => {
      let taken = 0;
      let free = 0;
      return [[1, 3], [2, 5], [4, 7], [6, 9], [8, 10]].map(([start, end]) => {
        if (start >= free) { taken += 1; free = end; }
        return [`${start} to ${end}`, taken, free];
      });
    },
  },

  example: {
    steps: [
      { goal: 'The request that ends first leaves the most room for the rest', code: 'function mostBookings(requests) {\n  const byEnd = [...requests].sort((a, b) => a[1] - b[1]);' },
      { goal: 'Nothing is taken yet', code: '  let taken = 0;\n  let free = -Infinity;' },
      { goal: 'Accept whatever starts once the phone is free', code: '  for (const [start, end] of byEnd) {\n    if (start >= free) {\n      taken += 1;\n      free = end;\n    }\n  }\n  return taken;\n}' },
    ],
    cost: 'One sort and one pass.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  const byEnd = [...requests].sort((a, b) => a[0] - b[0]);', instead: '  const byEnd = [...requests].sort((a, b) => a[1] - b[1]);' },
      { wrong: '    if (start > free) {', instead: '    if (start >= free) {' },
    ],
  },

  write: {
    starter: 'function mostBookings(requests) {\n  // Each request [start, end] has start before end. One may start as another ends.\n  // Return the largest number that can all be accepted.\n  return 0;\n}\n',
    tests: [
      { name: 'one long request against two short', call: 'mostBookings', args: [[[1, 10], [2, 3], [4, 5]]], expected: 2 },
      { name: 'back to back is allowed', call: 'mostBookings', args: [[[1, 2], [2, 3]]], expected: 2 },
      { name: 'all overlap', call: 'mostBookings', args: [[[1, 4], [2, 5], [3, 6]]], expected: 1 },
      { name: 'the short one in the middle', call: 'mostBookings', args: [[[1, 4], [3, 5], [4, 8]]], expected: 2 },
      { name: 'no requests', call: 'mostBookings', args: [[]], expected: 0 },
      { name: '60 requests that never clash, in time', call: 'mostBookings', args: [apart(60)], expected: 60 },
    ],
  },

  twist: {
    fn: 'fewestChecks',
    prompt: 'Write fewestChecks(windows): each window [from, to] needs one health check at some moment inside it, ends included. Return the fewest moments that cover every window.',
    starter: 'function fewestChecks(windows) {\n  return 0;\n}\n',
    driver: '',
    solution: [
      'function fewestChecks(windows) {',
      '  let checks = 0;',
      '  let last = -Infinity;',
      '  for (const [from, to] of [...windows].sort((a, b) => a[1] - b[1])) {',
      '    if (from > last) {',
      '      checks += 1;',
      '      last = to;',
      '    }',
      '  }',
      '  return checks;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'two that share and one alone', call: 'fewestChecks', args: [[[1, 4], [2, 5], [6, 8]]], expected: 2 },
      { name: 'a shared end counts', call: 'fewestChecks', args: [[[1, 2], [2, 3]]], expected: 1 },
      { name: 'a short window inside a long one', call: 'fewestChecks', args: [[[1, 10], [2, 3], [8, 9]]], expected: 2 },
      { name: 'no windows', call: 'fewestChecks', args: [[]], expected: 0 },
      { name: '100,000 separate windows, in time', call: 'fewestChecks', args: [apart(100_000)], expected: 100_000 },
    ],
  },

  uses: 'The same pattern fits the most jobs on one worker, places the fewest checks and builds compression codes.',
};
