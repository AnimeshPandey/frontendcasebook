// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const ones = (count) => Array(count).fill(1);
const upTo = (count) => Array.from({ length: count }, (_, i) => i + 1);

export default {
  slug: 'prefix-sums',
  fn: 'totals',
  title: 'Prefix sums: answer any range with one subtraction',
  summary: 'Add the list up once, then get the total of any stretch from two numbers.',

  workBug: {
    story: 'A usage export lists the total for each date range a customer asked for. It was quick in review with a month of data. A customer with years of daily counts and 200,000 ranges waited so long that they gave up.',
    code: [
      'function totals(counts, ranges) {',
      '  return ranges.map(([from, to]) => counts.slice(from, to + 1).reduce((sum, count) => sum + count, 0));',
      '}',
    ].join('\n'),
    why: 'Each range adds its days again. Twice the data and twice the ranges is four times the work.',
  },

  predict: {
    question: 'This version adds up once and then subtracts. The counts are 4, 1, 3 and 2, and the range asks for positions 1 to 2. What does it return?',
    code: [
      'function totals(counts, ranges) {',
      '  const running = [];',
      '  let sum = 0;',
      '  for (const count of counts) {',
      '    sum += count;',
      '    running.push(sum);',
      '  }',
      '  return ranges.map(([from, to]) => running[to] - running[from]);',
      '}',
    ].join('\n'),
    args: [[4, 1, 3, 2], [[1, 2]]],
    options: ['[3]', '[4]', '[8]'],
    answer: '[3]',
    hint: 'Write the four running totals down and look at which days the subtraction removes.',
    because: 'running[from] already includes the day at from, so taking it away loses that day. The answer should be 1 + 3 = 4.',
  },

  // Each row: the range asked for, then the two running totals that answer it.
  trace: {
    legend: 'Range {}: which two totals do you subtract?',
    columns: ['Range', 'Total after the range', 'Total before it'],
    asks: ['Running total after the range', 'Running total before the range'],
    words: ['the total after the range', 'the total before it'],
    done: 'That is the whole trace. Each range took one subtraction.',
    rows: [['1 to 2', 8, 4], ['0 to 3', 10, 0], ['3 to 4', 15, 8], ['2 to 2', 8, 5]],
    run: () => {
      const before = [0];
      for (const count of [4, 1, 3, 2, 5]) before.push(before[before.length - 1] + count);
      return [[1, 2], [0, 3], [3, 4], [2, 2]].map(([from, to]) => [`${from} to ${to}`, before[to + 1], before[from]]);
    },
  },

  example: {
    steps: [
      { goal: 'Before any day, the total is zero', code: 'function totals(counts, ranges) {\n  const before = [0];' },
      { goal: 'Add each day to the total before it', code: '  for (const count of counts) {\n    before.push(before[before.length - 1] + count);\n  }' },
      { goal: 'A range is the total after its last day, less the total before its first', code: '  return ranges.map(([from, to]) => before[to + 1] - before[from]);\n}' },
    ],
    cost: 'One pass to build the totals, then one subtraction for each range.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  const before = [];', instead: '  const before = [0];' },
      { wrong: '  return ranges.map(([from, to]) => before[to] - before[from]);', instead: '  return ranges.map(([from, to]) => before[to + 1] - before[from]);' },
    ],
  },

  write: {
    starter: 'function totals(counts, ranges) {\n  // Each range is [from, to], both included. Return one total for each range, in order.\n  return [];\n}\n',
    tests: [
      { name: 'one range in the middle', call: 'totals', args: [[4, 1, 3, 2], [[1, 2]]], expected: [4] },
      { name: 'the whole list', call: 'totals', args: [[4, 1, 3, 2], [[0, 3]]], expected: [10] },
      { name: 'a single day', call: 'totals', args: [[4, 1, 3, 2], [[2, 2]]], expected: [3] },
      { name: 'several ranges', call: 'totals', args: [[4, 1, 3, 2, 5], [[3, 4], [0, 0], [1, 4]]], expected: [7, 4, 11] },
      { name: 'no ranges', call: 'totals', args: [[1, 2], []], expected: [] },
      { name: '200,000 ranges, in time', call: 'totals', args: [ones(200_000), upTo(200_000).reverse().map((n) => [0, n - 1])], expected: upTo(200_000).reverse() },
    ],
  },

  twist: {
    fn: 'periods',
    prompt: 'A balance changes each day, up or down. Write periods(changes, target). It returns how many stretches of days in a row add to exactly target.',
    starter: 'function periods(changes, target) {\n  return 0;\n}\n',
    driver: '',
    solution: [
      'function periods(changes, target) {',
      '  const seen = new Map([[0, 1]]);',
      '  let sum = 0;',
      '  let found = 0;',
      '  for (const change of changes) {',
      '    sum += change;',
      '    found += seen.get(sum - target) ?? 0;',
      '    seen.set(sum, (seen.get(sum) ?? 0) + 1);',
      '  }',
      '  return found;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'every day is the same', call: 'periods', args: [[1, 1, 1], 2], expected: 2 },
      { name: 'some days go down', call: 'periods', args: [[3, -1, 1, -3, 3], 3], expected: 4 },
      { name: 'a target of zero', call: 'periods', args: [[1, -1, 1, -1], 0], expected: 4 },
      { name: 'no days', call: 'periods', args: [[], 0], expected: 0 },
      { name: '200,000 days, in time', call: 'periods', args: [Array(200_000).fill(0), 0], expected: 20_000_100_000 },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'clicks',
    prompt: 'grid holds the number of clicks on each square of a page, as grid[row][column]. Each area is [top, left, bottom, right], counted from 0, with both ends included. Return the clicks inside each area. The grid can be 300 by 300, and there can be 100,000 areas.',
    starter: 'function clicks(grid, areas) {\n  \n}\n',
    solution: [
      'function clicks(grid, areas) {',
      '  // total[r][c] is the sum of the first r rows and c columns. The extra zeros remove the edge cases.',
      '  const total = [new Array((grid[0]?.length ?? 0) + 1).fill(0)];',
      '  grid.forEach((row, r) => {',
      '    let across = 0;',
      '    total.push([0, ...row.map((count, c) => { across += count; return total[r][c + 1] + across; })]);',
      '  });',
      '  return areas.map(([top, left, bottom, right]) => total[bottom + 1][right + 1] - total[top][right + 1] - total[bottom + 1][left] + total[top][left]);',
      '}',
    ].join('\n'),
    tests: [
      { name: 'one square', call: 'clicks', args: [[[5]], [[0, 0, 0, 0]]], expected: [5] },
      { name: 'three areas', call: 'clicks', args: [[[1, 2, 3], [4, 5, 6]], [[0, 0, 1, 2], [1, 1, 1, 2], [0, 2, 1, 2]]], expected: [21, 11, 9] },
      { name: 'no areas', call: 'clicks', args: [[[1, 1], [1, 1]], []], expected: [] },
      { name: 'single squares', call: 'clicks', args: [[[0, 7], [0, 0]], [[0, 0, 0, 0], [0, 1, 0, 1], [1, 0, 1, 1]]], expected: [0, 7, 0] },
      { name: '100,000 areas, in time', call: 'clicks', args: [Array.from({ length: 300 }, () => new Array(300).fill(1)), Array.from({ length: 100_000 }, (_, i) => [0, 0, 299 - (i % 2), 299])], expected: Array.from({ length: 100_000 }, (_, i) => (i % 2 ? 89_700 : 90_000)) },
    ],
  },

  uses: 'The same running totals answer date range reports, sum any rectangle of a grid and count stretches that hit a target.',
};
