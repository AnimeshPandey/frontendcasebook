// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const evens = (count) => Array.from({ length: count }, (_, i) => i * 2);
// Odd amounts match no even one, except the last, so a search from the start has to read everything.
const oddsThenOne = (count) => evens(count).map((n, i) => (i < count - 1 ? n + 1 : n));

export default {
  slug: 'two-pointers',
  fn: 'pair',
  title: 'Two pointers: find the pair without trying every pair',
  summary: 'Use the order of a sorted list to rule out many pairs with one comparison.',

  workBug: {
    story: 'A reconciliation screen has a button: find the two payments that add up to this bank line. It was quick in review with 40 payments. At month end it got 200,000, and the tab froze.',
    code: [
      'function pair(amounts, target) {',
      '  for (let i = 0; i < amounts.length; i += 1) {',
      '    for (let j = i + 1; j < amounts.length; j += 1) {',
      '      if (amounts[i] + amounts[j] === target) return [i, j];',
      '    }',
      '  }',
      '  return null;',
      '}',
    ].join('\n'),
    why: 'Every payment is tried against every later one. Twice the payments is four times the pairs.',
  },

  predict: {
    question: 'This version starts one index at each end of the sorted amounts. The amounts are 100, 250, 400 and 900 and the target is 800. What does it return?',
    code: [
      'function pair(amounts, target) {',
      '  let low = 0;',
      '  let high = amounts.length - 1;',
      '  while (low <= high) {',
      '    const sum = amounts[low] + amounts[high];',
      '    if (sum === target) return [low, high];',
      '    if (sum < target) low += 1;',
      '    else high -= 1;',
      '  }',
      '  return null;',
      '}',
    ].join('\n'),
    args: [[100, 250, 400, 900], 800],
    options: ['null', '[2,2]', '[1,3]'],
    answer: '[2,2]',
    hint: 'Follow low and high until they meet, and look at the condition of the loop.',
    because: 'With <= the two indexes may point at the same payment, so 400 is counted twice. No two different payments add to 800. The test must be <.',
  },

  trace: {
    legend: 'Comparison {}: which two indexes are compared?',
    columns: ['Comparison', 'Low index', 'High index'],
    asks: ['Low index', 'High index'],
    words: ['the low index', 'the high index'],
    done: 'That is the whole trace. The fifth comparison adds to 105.',
    rows: [[1, 0, 5], [2, 0, 4], [3, 1, 4], [4, 2, 4], [5, 2, 3]],
    run: () => {
      const amounts = [20, 30, 45, 60, 70, 90];
      const rows = [];
      let low = 0;
      let high = amounts.length - 1;
      while (low < high) {
        rows.push([rows.length + 1, low, high]);
        const sum = amounts[low] + amounts[high];
        if (sum === 105) break;
        if (sum < 105) low += 1;
        else high -= 1;
      }
      return rows;
    },
  },

  example: {
    steps: [
      { goal: 'Start with the smallest and the largest', code: 'function pair(amounts, target) {\n  let low = 0;\n  let high = amounts.length - 1;' },
      { goal: 'Keep going while they are two different payments', code: '  while (low < high) {' },
      { goal: 'Compare their sum with the target', code: '    const sum = amounts[low] + amounts[high];\n    if (sum === target) return [low, high];' },
      { goal: 'Move the one index that can improve the sum', code: '    if (sum < target) low += 1;\n    else high -= 1;\n  }' },
      { goal: 'No pair exists', code: '  return null;\n}' },
    ],
    cost: 'Each comparison moves one index and they never move back, so there is at most one comparison for each payment.',
  },

  parsons: {
    distractors: [
      { wrong: '  while (low <= high) {', instead: '  while (low < high) {' },
      { wrong: '    if (sum < target) high -= 1;', instead: '    if (sum < target) low += 1;' },
    ],
  },

  write: {
    starter: 'function pair(amounts, target) {\n  // amounts are in rising order. Return the indexes of two different ones that add to target, lower first, or null.\n  return null;\n}\n',
    tests: [
      { name: 'no payments', call: 'pair', args: [[], 10], expected: null },
      { name: 'one payment is not a pair', call: 'pair', args: [[5], 10], expected: null },
      { name: 'the only two', call: 'pair', args: [[1, 9], 10], expected: [0, 1] },
      { name: 'the same payment twice', call: 'pair', args: [[100, 250, 400, 900], 800], expected: null },
      { name: 'a pair in the middle', call: 'pair', args: [[20, 30, 45, 60, 70, 90], 105], expected: [2, 3] },
      { name: '200,000 payments, in time', call: 'pair', args: [evens(200_000), 799_994], expected: [199_998, 199_999] },
    ],
  },

  twist: {
    fn: 'matched',
    prompt: 'Two sorted lists of amounts: what was invoiced and what was paid. Write matched(invoices, payments). It returns, in order, each invoiced amount that has a payment of its own.',
    starter: 'function matched(invoices, payments) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function matched(invoices, payments) {',
      '  const found = [];',
      '  let i = 0;',
      '  let j = 0;',
      '  while (i < invoices.length && j < payments.length) {',
      '    if (invoices[i] < payments[j]) i += 1;',
      '    else if (invoices[i] > payments[j]) j += 1;',
      '    else {',
      '      found.push(invoices[i]);',
      '      i += 1;',
      '      j += 1;',
      '    }',
      '  }',
      '  return found;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'some match', call: 'matched', args: [[10, 20, 30, 40], [20, 40, 50]], expected: [20, 40] },
      { name: 'each payment is used once', call: 'matched', args: [[10, 10, 10], [10, 10]], expected: [10, 10] },
      { name: 'nothing to match', call: 'matched', args: [[], [10]], expected: [] },
      { name: 'large lists, in time', call: 'matched', args: [evens(200_000), oddsThenOne(200_000)], expected: [399_998] },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'batches',
    prompt: 'sizes are the sizes of files, in rising order. A batch carries one or two files and at most limit bytes. Return the fewest batches that carry them all. No file is larger than limit. There can be 200,000 files.',
    starter: 'function batches(sizes, limit) {\n  \n}\n',
    solution: [
      'function batches(sizes, limit) {',
      '  let small = 0;',
      '  let large = sizes.length - 1;',
      '  let used = 0;',
      '  while (small <= large) {',
      '    // The largest file leaves now. The smallest goes with it if the two fit.',
      '    if (small < large && sizes[small] + sizes[large] <= limit) small += 1;',
      '    large -= 1;',
      '    used += 1;',
      '  }',
      '  return used;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'no files', call: 'batches', args: [[], 10], expected: 0 },
      { name: 'one file', call: 'batches', args: [[4], 10], expected: 1 },
      { name: 'a pair that just fits', call: 'batches', args: [[4, 6], 10], expected: 1 },
      { name: 'a pair that does not', call: 'batches', args: [[4, 7], 10], expected: 2 },
      { name: 'three pairs', call: 'batches', args: [[2, 3, 4, 5, 6, 7], 9], expected: 3 },
      { name: 'large files go alone', call: 'batches', args: [[1, 2, 3, 9, 9], 10], expected: 3 },
      { name: '200,000 files, in time', call: 'batches', args: [Array.from({ length: 200_000 }, (_, i) => (i < 50_000 ? 300 : 700)), 1_000], expected: 150_000 },
    ],
  },

  uses: 'The same two indexes merge two sorted logs, find what was added and removed between two sorted lists of ids, and remove duplicates in place.',
};
