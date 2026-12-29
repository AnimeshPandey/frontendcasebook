// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const word = (length, step) => Array.from({ length }, (_, i) => 'abcde'[(i * step) % 5]).join('');

export default {
  slug: 'dynamic-programming',
  fn: 'distance',
  title: 'Dynamic programming: solve each small case once',
  summary: 'Count the fewest changes between two words by filling a table, one row at a time.',

  workBug: {
    story: 'A search box suggests the closest known word when nothing matches. It tried every way of adding, removing and changing letters. Short words answered at once. A long product name froze the page.',
    code: [
      'function distance(a, b) {',
      '  if (!a.length) return b.length;',
      '  if (!b.length) return a.length;',
      '  if (a[0] === b[0]) return distance(a.slice(1), b.slice(1));',
      '  return 1 + Math.min(distance(a.slice(1), b), distance(a, b.slice(1)), distance(a.slice(1), b.slice(1)));',
      '}',
    ].join('\n'),
    why: 'Each mismatch opens three more searches, and they reach the same pairs of endings again and again.',
  },

  predict: {
    question: 'This version compares the letters in the same places. What does it return for "abcd" and "bcd"?',
    code: [
      'function distance(a, b) {',
      '  let changes = Math.abs(a.length - b.length);',
      '  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {',
      '    if (a[i] !== b[i]) changes += 1;',
      '  }',
      '  return changes;',
      '}',
    ].join('\n'),
    args: ['abcd', 'bcd'],
    options: ['1', '3', '4'],
    answer: '4',
    hint: 'What happens to every later letter when the first one is removed?',
    because: 'Removing the first letter shifts all the others, so every place differs. The right answer is 1. You cannot know which letters line up without trying, which is what the table does.',
  },

  // Each row: a letter of the first word, then the last cell of its row and the smallest in it.
  trace: {
    legend: 'Fill the row for the letter "{}". The first word is sun and the second is snow.',
    columns: ['Letter', 'Last cell of the row', 'Smallest cell in the row'],
    asks: ['Last cell of the row', 'Smallest cell in the row'],
    words: ['the last cell', 'the smallest cell'],
    done: 'That is the whole table. The last cell of the last row, 3, is the answer.',
    rows: [['s', 3, 0], ['u', 3, 1], ['n', 3, 1]],
    run: () => {
      const a = 'sun';
      const b = 'snow';
      let above = [0, 1, 2, 3, 4];
      return [...a].map((letter, i) => {
        const row = [i + 1];
        for (let j = 1; j <= b.length; j += 1) row[j] = Math.min(above[j - 1] + (letter === b[j - 1] ? 0 : 1), above[j] + 1, row[j - 1] + 1);
        above = row;
        return [letter, row[b.length], Math.min(...row)];
      });
    },
  },

  example: {
    steps: [
      { goal: 'The row for an empty first word: add every letter of the second', code: 'function distance(a, b) {\n  let above = Array.from({ length: b.length + 1 }, (_, j) => j);' },
      { goal: 'One row for each letter of the first word', code: '  for (let i = 1; i <= a.length; i += 1) {\n    const row = [i];' },
      { goal: 'Each cell takes the cheapest of change, remove and add', code: '    for (let j = 1; j <= b.length; j += 1) {\n      const change = above[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);\n      row[j] = Math.min(change, above[j] + 1, row[j - 1] + 1);\n    }' },
      { goal: 'Only the row above is ever needed', code: '    above = row;\n  }\n  return above[b.length];\n}' },
    ],
    cost: 'One cell for each pair of letters, and memory for one row.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  let above = Array.from({ length: b.length + 1 }, () => 0);', instead: '  let above = Array.from({ length: b.length + 1 }, (_, j) => j);' },
      { wrong: '      const change = above[j - 1] + 1;', instead: '      const change = above[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);' },
    ],
  },

  write: {
    starter: 'function distance(a, b) {\n  // Return the fewest single letter changes, additions and removals that turn a into b.\n  return 0;\n}\n',
    tests: [
      { name: 'one letter removed from the front', call: 'distance', args: ['abcd', 'bcd'], expected: 1 },
      { name: 'kitten and sitting', call: 'distance', args: ['kitten', 'sitting'], expected: 3 },
      { name: 'from nothing', call: 'distance', args: ['', 'abc'], expected: 3 },
      { name: 'the same word', call: 'distance', args: ['node', 'node'], expected: 0 },
      { name: 'nothing in common', call: 'distance', args: ['abc', 'xyz'], expected: 3 },
      { name: 'two words of 1,000 letters, in time', call: 'distance', args: [word(1000, 1), `x${word(1000, 1)}`], expected: 1 },
      { name: 'two long words that differ all through, in time', call: 'distance', args: ['a'.repeat(1000), 'b'.repeat(1000)], expected: 1000 },
    ],
  },

  twist: {
    fn: 'fewestCoins',
    prompt: 'Write fewestCoins(coins, amount): the fewest coins that add up to the amount, using each value as often as you like, or -1 if none do.',
    starter: 'function fewestCoins(coins, amount) {\n  return -1;\n}\n',
    driver: '',
    solution: [
      'function fewestCoins(coins, amount) {',
      '  const best = [0];',
      '  for (let total = 1; total <= amount; total += 1) {',
      '    best[total] = Infinity;',
      '    for (const coin of coins) {',
      '      if (coin <= total) best[total] = Math.min(best[total], best[total - coin] + 1);',
      '    }',
      '  }',
      '  return best[amount] === Infinity ? -1 : best[amount];',
      '}',
    ].join('\n'),
    tests: [
      { name: 'the largest coin first is not the best', call: 'fewestCoins', args: [[1, 3, 4], 6], expected: 2 },
      { name: 'no way', call: 'fewestCoins', args: [[2], 3], expected: -1 },
      { name: 'nothing to pay', call: 'fewestCoins', args: [[5], 0], expected: 0 },
      { name: 'one coin', call: 'fewestCoins', args: [[7], 14], expected: 2 },
      { name: 'an amount of 5,000, in time', call: 'fewestCoins', args: [[3, 7, 11], 5000], expected: 456 },
    ],
  },

  uses: 'The same table drives spelling suggestions, text diffs and matching typed names against records.',
};
