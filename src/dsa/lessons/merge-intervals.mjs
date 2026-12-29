// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const jumbled = (count) => Array.from({ length: count }, (_, i) => ((i * 7919) % count) * 10).map((start) => [start, start + 5]);
const apart = (count) => Array.from({ length: count }, (_, i) => [i * 10, i * 10 + 5]);
const allAtOnce = (count) => Array.from({ length: count }, (_, i) => [i, 2 * count + i]);

export default {
  slug: 'merge-intervals',
  fn: 'busy',
  title: 'Merging ranges: sort first, then walk once',
  summary: 'Turn overlapping times into busy blocks, and count how many happen at once.',

  workBug: {
    story: 'A team calendar shades the hours when somebody is busy. It compared each meeting with every other and joined those that overlapped. For one team it was instant. For the whole company the page stopped responding.',
    code: [
      'function busy(meetings) {',
      '  const blocks = meetings.map(([start, end]) => [start, end]);',
      '  for (let i = 0; i < blocks.length; i += 1) {',
      '    for (let j = i + 1; j < blocks.length; j += 1) {',
      '      if (blocks[j][0] <= blocks[i][1] && blocks[i][0] <= blocks[j][1]) {',
      '        blocks[i] = [Math.min(blocks[i][0], blocks[j][0]), Math.max(blocks[i][1], blocks[j][1])];',
      '        blocks.splice(j, 1);',
      '        j = i;',
      '      }',
      '    }',
      '  }',
      '  return blocks.sort((a, b) => a[0] - b[0]);',
      '}',
    ].join('\n'),
    why: 'When few meetings overlap, each is compared with nearly all the others, so twice the meetings is about four times the comparisons.',
  },

  predict: {
    question: 'This version sorts first and walks once. One meeting runs from 1 to 10 and another from 2 to 3. What does it return?',
    code: [
      'function busy(meetings) {',
      '  const sorted = [...meetings].sort((a, b) => a[0] - b[0]);',
      '  const blocks = [];',
      '  for (const [start, end] of sorted) {',
      '    const last = blocks[blocks.length - 1];',
      '    if (last && start <= last[1]) last[1] = end;',
      '    else blocks.push([start, end]);',
      '  }',
      '  return blocks;',
      '}',
    ].join('\n'),
    args: [[[1, 10], [2, 3]]],
    options: ['[[1,10]]', '[[1,3]]', '[[1,10],[2,3]]'],
    answer: '[[1,3]]',
    hint: 'What happens to the end of the block when the second meeting is inside the first?',
    because: 'The second meeting overwrites the end, so the block shrinks to 3. The end of a block must be the larger of the two.',
  },

  // Each row: the meeting, then the number of blocks and the end of the last one.
  trace: {
    legend: 'The next meeting is {}',
    columns: ['Next meeting', 'Blocks so far', 'End of the last block'],
    asks: ['Blocks so far', 'End of the last block'],
    words: ['the number of blocks', 'the end of the last block'],
    done: 'That is the whole trace. Five meetings became two busy blocks, 1 to 6 and 8 to 12.',
    rows: [['1 to 3', 1, 3], ['2 to 6', 1, 6], ['8 to 10', 2, 10], ['9 to 9', 2, 10], ['10 to 12', 2, 12]],
    run: () => {
      const blocks = [];
      return [[1, 3], [2, 6], [8, 10], [9, 9], [10, 12]].map(([start, end]) => {
        const last = blocks[blocks.length - 1];
        if (last && start <= last[1]) last[1] = Math.max(last[1], end);
        else blocks.push([start, end]);
        return [`${start} to ${end}`, blocks.length, blocks[blocks.length - 1][1]];
      });
    },
  },

  example: {
    steps: [
      { goal: 'Put the meetings in the order they start, without changing the list given', code: 'function busy(meetings) {\n  const sorted = [...meetings].sort((a, b) => a[0] - b[0]);' },
      { goal: 'Build the blocks as you walk', code: '  const blocks = [];\n  for (const [start, end] of sorted) {\n    const last = blocks[blocks.length - 1];' },
      { goal: 'A meeting that starts inside the last block can only stretch it', code: '    if (last && start <= last[1]) last[1] = Math.max(last[1], end);' },
      { goal: 'Otherwise it starts a new block', code: '    else blocks.push([start, end]);\n  }\n  return blocks;\n}' },
    ],
    cost: 'The sort is the dearest part. The walk after it looks at each meeting once.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  const sorted = [...meetings].sort();', instead: '  const sorted = [...meetings].sort((a, b) => a[0] - b[0]);' },
      { wrong: '    if (last && start <= last[1]) last[1] = end;', instead: '    if (last && start <= last[1]) last[1] = Math.max(last[1], end);' },
    ],
  },

  write: {
    starter: 'function busy(meetings) {\n  // Each meeting is [start, end]. Return the busy blocks in order. Meetings that touch are one block.\n  return [];\n}\n',
    tests: [
      { name: 'two overlap and one is apart', call: 'busy', args: [[[1, 3], [2, 6], [8, 9]]], expected: [[1, 6], [8, 9]] },
      { name: 'one inside another', call: 'busy', args: [[[1, 10], [2, 3]]], expected: [[1, 10]] },
      { name: 'meetings that touch', call: 'busy', args: [[[1, 2], [2, 3]]], expected: [[1, 3]] },
      { name: 'given in any order', call: 'busy', args: [[[10, 11], [2, 3]]], expected: [[2, 3], [10, 11]] },
      { name: 'no meetings', call: 'busy', args: [[]], expected: [] },
      { name: '100,000 meetings, in time', call: 'busy', args: [jumbled(100_000)], expected: apart(100_000) },
    ],
  },

  twist: {
    fn: 'rooms',
    prompt: 'Write rooms(meetings): how many rooms are needed so that no two meetings share one at the same time. Each meeting ends after it starts, and its room is free at that moment.',
    starter: 'function rooms(meetings) {\n  return 0;\n}\n',
    driver: '',
    solution: [
      'function rooms(meetings) {',
      '  const starts = meetings.map((m) => m[0]).sort((a, b) => a - b);',
      '  const ends = meetings.map((m) => m[1]).sort((a, b) => a - b);',
      '  let freed = 0;',
      '  let most = 0;',
      '  starts.forEach((start, begun) => {',
      '    while (ends[freed] <= start) freed += 1;',
      '    most = Math.max(most, begun + 1 - freed);',
      '  });',
      '  return most;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'three at once', call: 'rooms', args: [[[1, 4], [2, 5], [3, 6]]], expected: 3 },
      { name: 'one after another', call: 'rooms', args: [[[1, 2], [2, 3]]], expected: 1 },
      { name: 'a long one and two short ones', call: 'rooms', args: [[[1, 10], [2, 3], [4, 5]]], expected: 2 },
      { name: 'no meetings', call: 'rooms', args: [[]], expected: 0 },
      { name: '100,000 meetings at once, in time', call: 'rooms', args: [allAtOnce(100_000)], expected: 100_000 },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'gaps',
    prompt: 'Each meeting is [start, end], with whole numbers up to a billion. Return the free stretches between from and to, as [start, end] pairs in rising order, leaving out any with no length. Every meeting ends after it starts. There can be 100,000 meetings, in any order.',
    starter: 'function gaps(from, to, meetings) {\n  \n}\n',
    solution: [
      'function gaps(from, to, meetings) {',
      '  const free = [];',
      '  let clear = from; // everything before this is booked or already reported',
      '  for (const [start, end] of [...meetings].sort((a, b) => a[0] - b[0])) {',
      '    if (start >= to) break;',
      '    if (start > clear) free.push([clear, start]);',
      '    clear = Math.max(clear, end);',
      '  }',
      '  if (clear < to) free.push([clear, to]);',
      '  return free;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'an empty day', call: 'gaps', args: [0, 100, []], expected: [[0, 100]] },
      { name: 'two meetings', call: 'gaps', args: [0, 100, [[10, 20], [30, 40]]], expected: [[0, 10], [20, 30], [40, 100]] },
      { name: 'overlapping and out of order', call: 'gaps', args: [0, 100, [[50, 70], [10, 60], [65, 80]]], expected: [[0, 10], [80, 100]] },
      { name: 'meetings over both edges', call: 'gaps', args: [100, 200, [[0, 110], [190, 300]]], expected: [[110, 190]] },
      { name: 'no time left', call: 'gaps', args: [0, 50, [[0, 25], [25, 50]]], expected: [] },
      { name: 'meetings outside the day', call: 'gaps', args: [100, 200, [[0, 50], [300, 400]]], expected: [[100, 200]] },
      { name: '100,000 meetings, in time', call: 'gaps', args: [0, 1_000_000_000, Array.from({ length: 100_000 }, (_, i) => [(99_999 - i) * 10_000, (99_999 - i) * 10_000 + 5_000])], expected: Array.from({ length: 100_000 }, (_, i) => [i * 10_000 + 5_000, (i + 1) * 10_000]) },
    ],
  },

  uses: 'The same walk shades busy hours, joins highlighted spans of text and finds the peak number of open connections.',
};
