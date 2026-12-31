// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const lines = (...all) => all.join('\n');
// Ids 1 to count scanned in, then out in the opposite order, and one more that never left. Too long to write out.
const day = (count) => [
  ...Array.from({ length: count }, (_, i) => i + 1),
  ...Array.from({ length: count }, (_, i) => count - i),
  count + 1,
];

export default {
  slug: 'bit-tricks',
  fn: 'onlyOnce',
  title: 'Bits and numbers: one pass with XOR, and where 32 bits end',
  summary: 'Pairs cancel under XOR, so one number can stand in for a whole table. Bit operators cut numbers to 32 bits.',

  workBug: {
    story: 'A warehouse scanned every pallet on the way in and again on the way out. At closing time a script looked for the pallet with only one scan, by asking for each scan whether the same id appeared anywhere else. It was instant on a quiet day and ran for minutes after a busy week.',
    code: lines(
      'function onlyOnce(ids) {',
      '  return ids.find((id) => ids.indexOf(id) === ids.lastIndexOf(id));',
      '}',
    ),
    why: 'Each question reads the list again from one end or the other, so ten times the scans is about a hundred times the work.',
  },

  predict: {
    question: 'This version uses | in place of ^. The scans are 5, 3 and 5. What does it return?',
    code: lines(
      'function onlyOnce(ids) {',
      '  let held = 0;',
      '  for (const id of ids) {',
      '    held |= id;',
      '  }',
      '  return held;',
      '}',
    ),
    args: [[5, 3, 5]],
    options: ['3', '7', '13'],
    answer: '7',
    hint: 'Write 5 and 3 in bits. Can OR ever turn a bit off again?',
    because: '5 is 101 and 3 is 011, so OR gives 111, which is 7. OR only ever turns bits on. XOR turns a bit on the first time and off the second, so a pair leaves nothing behind.',
  },

  trace: {
    legend: 'Step {} on the scans 5, 3, 5, 9, 3',
    columns: ['Step', 'Id scanned', 'Value held'],
    asks: ['Id scanned', 'Value held'],
    words: ['which id', 'the value held'],
    done: 'The value left is 9, the only id scanned once. Along the way it held numbers such as 6 and 10 that are nobody.',
    rows: [['1', 5, 5], ['2', 3, 6], ['3', 5, 3], ['4', 9, 10], ['5', 3, 9]],
    run: () => {
      let held = 0;
      return [5, 3, 5, 9, 3].map((id, i) => {
        held ^= id;
        return [String(i + 1), id, held];
      });
    },
  },

  example: {
    steps: [
      {
        goal: 'Start with nothing held: XOR with 0 changes nothing',
        code: 'function onlyOnce(ids) {\n  let held = 0;',
      },
      {
        goal: 'Fold every scan into the one value',
        code: '  for (const id of ids) {\n    held ^= id;\n  }',
      },
      {
        goal: 'Every pair has cancelled, so what is left is the single id',
        code: '  return held;\n}',
      },
    ],
    cost: 'One read of each scan, and one number of memory however many scans there are.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  let held = ids[0];', instead: '  let held = 0;' },
      { wrong: '    held |= id;', instead: '    held ^= id;' },
    ],
  },

  write: {
    starter: "function onlyOnce(ids) {\n  // Every id appears twice, except one that appears once. Return that one.\n  // Ids are whole numbers from 1 to 1,000,000. A day can have hundreds of thousands of scans.\n  return 0;\n}\n",
    tests: [
      { name: 'one scan', call: 'onlyOnce', args: [[42]], expected: 42 },
      { name: 'the single one is last', call: 'onlyOnce', args: [[5, 5, 3]], expected: 3 },
      { name: 'pairs apart', call: 'onlyOnce', args: [[5, 3, 5, 9, 3]], expected: 9 },
      { name: 'the single one is first', call: 'onlyOnce', args: [[7, 2, 2]], expected: 7 },
      { name: 'a large id', call: 'onlyOnce', args: [[1_000_000, 8, 8]], expected: 1_000_000 },
      { name: '200,001 scans, in time', call: 'onlyOnce', args: [day(100_000)], expected: 100_001 },
    ],
  },

  twist: {
    fn: 'twoOnce',
    prompt: 'Now two ids were scanned once and all the others twice. Write twoOnce(ids) and return the two, smaller first, without keeping a table.',
    starter: 'function twoOnce(ids) {\n  // XOR of everything gives a ^ b. Pick one bit where a and b differ.\n  return [];\n}\n',
    driver: '',
    solution: lines(
      'function twoOnce(ids) {',
      '  let both = 0;',
      '  for (const id of ids) both ^= id;',
      '  // The lowest bit that is on in both is a bit where the two ids differ.',
      '  const bit = both & -both;',
      '  let one = 0;',
      '  for (const id of ids) if (id & bit) one ^= id;',
      '  return [one, one ^ both].sort((a, b) => a - b);',
      '}',
    ),
    tests: [
      { name: 'only the two', call: 'twoOnce', args: [[9, 4]], expected: [4, 9] },
      { name: 'among pairs', call: 'twoOnce', args: [[1, 2, 1, 3, 2, 5]], expected: [3, 5] },
      { name: 'they differ in one bit', call: 'twoOnce', args: [[6, 8, 7, 8]], expected: [6, 7] },
      { name: 'large ids', call: 'twoOnce', args: [[1_000_000, 12, 999_999, 12]], expected: [999_999, 1_000_000] },
      { name: '200,002 scans', call: 'twoOnce', args: [[...day(100_000), 100_002]], expected: [100_001, 100_002] },
    ],
  },

  uses: 'The same ideas, a few bits standing for yes and no answers and knowing how far a number reaches, sit behind permission flags, feature switches, id formats, hashing and checksums.',
};
