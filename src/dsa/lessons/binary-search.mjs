// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const tops = (count) => Array.from({ length: count }, (_, i) => i * 10);
// Every row once, in a jumbled order, so that walking on from the last answer is no shortcut.
const jumbled = (count) => Array.from({ length: count }, (_, i) => (i * 7919) % count);
const inside = (count) => jumbled(count).map((row) => row * 10 + 5);

export default {
  slug: 'binary-search',
  fn: 'rowsAt',
  title: 'Binary search: find the place without looking everywhere',
  summary: 'Halve a sorted range until one place is left, and get the edges right.',

  workBug: {
    story: 'A long table draws only the rows on screen. To find the first one, each scroll position was checked against every row. It was smooth with 500 rows and stuttered with 100,000.',
    code: [
      'function rowsAt(tops, positions) {',
      '  return positions.map((position) => tops.filter((top) => top <= position).length - 1);',
      '}',
    ].join('\n'),
    why: 'Each position reads every row, although the rows are in order and most of them cannot be the answer.',
  },

  predict: {
    question: 'This version searches by halving. The row tops are 0, 40, 100 and 150, and the scroll position is 200. What does it return?',
    code: [
      'function rowsAt(tops, positions) {',
      '  return positions.map((position) => {',
      '    let low = 0;',
      '    let high = tops.length - 1;',
      '    while (low < high) {',
      '      const middle = Math.floor((low + high) / 2);',
      '      if (tops[middle] <= position) low = middle + 1;',
      '      else high = middle;',
      '    }',
      '    return low - 1;',
      '  });',
      '}',
    ].join('\n'),
    args: [[0, 40, 100, 150], [200]],
    options: ['[2]', '[3]', '[4]'],
    answer: '[2]',
    hint: 'Write low and high after each step and see where the loop stops.',
    because: 'low and high are places where the answer can end, and the end after the last row is one of them. Starting high at the last index leaves it out, so the last row is never found.',
  },

  // Each row: the step, then low and high after it.
  trace: {
    legend: 'Step {}: what are low and high after it?',
    columns: ['Step', 'Low', 'High'],
    asks: ['Low after this step', 'High after this step'],
    words: ['low', 'high'],
    done: 'That is the whole trace. Low and high met at 11, so the row on screen is row 10.',
    rows: [[1, 8, 15], [2, 8, 11], [3, 10, 11], [4, 11, 11]],
    run: () => {
      const list = [0, 40, 100, 150, 230, 300, 360, 420, 500, 560, 600, 700, 760, 820, 900];
      const rows = [];
      let low = 0;
      let high = list.length;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (list[middle] <= 610) low = middle + 1;
        else high = middle;
        rows.push([rows.length + 1, low, high]);
      }
      return rows;
    },
  },

  example: {
    steps: [
      { goal: 'Answer each position on its own', code: 'function rowsAt(tops, positions) {\n  return positions.map((position) => {' },
      { goal: 'The first row below the position is somewhere from 0 to the length', code: '    let low = 0;\n    let high = tops.length;' },
      { goal: 'Halve until one place is left', code: '    while (low < high) {\n      const middle = Math.floor((low + high) / 2);' },
      { goal: 'Keep the half that can still hold the answer', code: '      if (tops[middle] <= position) low = middle + 1;\n      else high = middle;\n    }' },
      { goal: 'The row on screen is the one before that place', code: '    return low - 1;\n  });\n}' },
    ],
    cost: 'Each step halves what is left, so 100,000 rows take at most 17 steps.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    let high = tops.length - 1;', instead: '    let high = tops.length;' },
      { wrong: '      if (tops[middle] < position) low = middle + 1;', instead: '      if (tops[middle] <= position) low = middle + 1;' },
    ],
  },

  write: {
    starter: 'function rowsAt(tops, positions) {\n  // tops are the rising top edges of the rows, the first is 0. For each position, return the row it is in.\n  return [];\n}\n',
    tests: [
      { name: 'inside the second row', call: 'rowsAt', args: [[0, 40, 100, 150], [50]], expected: [1] },
      { name: 'exactly at the top of a row', call: 'rowsAt', args: [[0, 40, 100, 150], [100]], expected: [2] },
      { name: 'past the top of the last row', call: 'rowsAt', args: [[0, 40, 100, 150], [200]], expected: [3] },
      { name: 'at the very start', call: 'rowsAt', args: [[0, 40, 100, 150], [0]], expected: [0] },
      { name: 'several positions, in any order', call: 'rowsAt', args: [[0, 40, 100, 150], [151, 0, 39]], expected: [3, 0, 0] },
      { name: '200,000 positions in 200,000 rows, in time', call: 'rowsAt', args: [tops(200_000), inside(200_000)], expected: jumbled(200_000) },
    ],
  },

  twist: {
    fn: 'firstFailing',
    prompt: 'A build broke somewhere in a run of versions numbered from 0. Write firstFailing(count, passes). passes(i) is true until the first broken version and false from then on. Return its number, or count if all pass. Each call is a full build, so make few.',
    starter: 'function firstFailing(count, passes) {\n  return 0;\n}\n',
    driver: 'const run = (count, firstBad) => {\n  let calls = 0;\n  const answer = firstFailing(count, (i) => { calls += 1; return i < firstBad; });\n  return { answer, fewCalls: calls <= 2 + Math.ceil(Math.log2(count + 1)) };\n};\n',
    solution: [
      'function firstFailing(count, passes) {',
      '  let low = 0;',
      '  let high = count;',
      '  while (low < high) {',
      '    const middle = Math.floor((low + high) / 2);',
      '    if (passes(middle)) low = middle + 1;',
      '    else high = middle;',
      '  }',
      '  return low;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'broke in the middle', call: 'run', args: [10, 7], expected: { answer: 7, fewCalls: true } },
      { name: 'the first one is broken', call: 'run', args: [10, 0], expected: { answer: 0, fewCalls: true } },
      { name: 'all of them pass', call: 'run', args: [10, 10], expected: { answer: 10, fewCalls: true } },
      { name: 'no versions', call: 'run', args: [0, 0], expected: { answer: 0, fewCalls: true } },
      { name: 'a million versions, with few builds', call: 'run', args: [1_000_000, 876_543], expected: { answer: 876_543, fewCalls: true } },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'smallestLimit',
    prompt: 'A worker handles files in the order given, one run each hour. A run takes files one after another while their total size stays at most the limit, and a file is never split. Return the smallest limit that finishes everything within hours runs. File sizes are whole numbers. There is at least one file and there can be 100,000. hours is at least 1.',
    starter: 'function smallestLimit(files, hours) {\n  \n}\n',
    solution: [
      'function smallestLimit(files, hours) {',
      '  const runsAt = (limit) => {',
      '    let used = 1;',
      '    let room = limit;',
      '    for (const size of files) {',
      '      if (size > room) {',
      '        used += 1;',
      '        room = limit;',
      '      }',
      '      room -= size;',
      '    }',
      '    return used;',
      '  };',
      '  let low = files.reduce((a, b) => Math.max(a, b), 0);',
      '  let high = files.reduce((a, b) => a + b, 0);',
      '  while (low < high) {',
      '    const middle = Math.floor((low + high) / 2);',
      '    if (runsAt(middle) <= hours) high = middle;',
      '    else low = middle + 1;',
      '  }',
      '  return low;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'one file', call: 'smallestLimit', args: [[10], 1], expected: 10 },
      { name: 'one run takes all', call: 'smallestLimit', args: [[3, 1, 4], 1], expected: 8 },
      { name: 'a run each', call: 'smallestLimit', args: [[3, 1, 4], 3], expected: 4 },
      { name: 'ten files in five runs', call: 'smallestLimit', args: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5], expected: 15 },
      { name: 'two runs', call: 'smallestLimit', args: [[7, 2, 5, 10, 8], 2], expected: 18 },
      { name: 'more hours than files', call: 'smallestLimit', args: [[5, 5], 10], expected: 5 },
      { name: '100,000 files, in time', call: 'smallestLimit', args: [new Array(100_000).fill(1_000_000), 100], expected: 1_000_000_000 },
    ],
  },

  uses: 'The same search finds the row under the scroll position, the commit that broke a build and the smallest server that can carry a load.',
};
