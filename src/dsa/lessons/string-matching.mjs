// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const lines = (...all) => all.join('\n');
const a = (count) => 'a'.repeat(count);

export default {
  slug: 'string-matching',
  fn: 'findAll',
  title: 'String matching: find every match without starting over',
  summary: 'Keep the part of a match that is still good, and never read a character of the text again.',

  workBug: {
    story: 'An upload service rejected files that held a marker string. It tried the marker at every position of the file and started the comparison over each time. One customer file was a long run of the same byte, the marker began with the same run, and the worker stayed busy until it was killed.',
    code: lines(
      'function findAll(text, pattern) {',
      '  const found = [];',
      '  if (pattern.length === 0) return found;',
      '  for (let start = 0; start + pattern.length <= text.length; start += 1) {',
      '    let n = 0;',
      '    while (n < pattern.length && text[start + n] === pattern[n]) n += 1;',
      '    if (n === pattern.length) found.push(start);',
      '  }',
      '  return found;',
      '}',
    ),
    why: 'After each try it forgets what it has just read, so the same characters are read again from the next position.',
  },

  predict: {
    question: 'This version remembers how many characters match, and sets that to 0 on any mismatch before reading the next one. What does it return for the text aaab and the pattern aab?',
    code: lines(
      'function findAll(text, pattern) {',
      '  const found = [];',
      '  let matched = 0;',
      '  for (let i = 0; i < text.length; i += 1) {',
      '    matched = text[i] === pattern[matched] ? matched + 1 : 0;',
      '    if (matched === pattern.length) {',
      '      found.push(i - matched + 1);',
      '      matched = 0;',
      '    }',
      '  }',
      '  return found;',
      '}',
    ),
    args: ['aaab', 'aab'],
    options: ['[1]', '[]', '[0]'],
    answer: '[]',
    hint: 'When the third character does not fit, is all of what was matched useless?',
    because: 'At the third a, the two characters matched so far are dropped, although the last of them and this one can still begin a match. A mismatch should keep as much as is still good.',
  },

  trace: {
    legend: 'Character {} of aabaaab',
    columns: ['Character', 'Times it fell back', 'Length kept'],
    asks: ['Times it fell back', 'Length kept'],
    words: ['how often it fell back', 'the length'],
    done: 'That is the whole table for aabaaab, with the 0 for its first character: 0, 1, 0, 1, 2, 2, 3.',
    rows: [['2, a', 0, 1], ['3, b', 1, 0], ['4, a', 0, 1], ['5, a', 0, 2], ['6, a', 1, 2], ['7, b', 0, 3]],
    run: () => {
      const pattern = 'aabaaab';
      const border = [0];
      return [...pattern].slice(1).map((char, n) => {
        let length = border[n];
        let falls = 0;
        while (length > 0 && char !== pattern[length]) {
          length = border[length - 1];
          falls += 1;
        }
        if (char === pattern[length]) length += 1;
        border.push(length);
        return [`${n + 2}, ${char}`, falls, length];
      });
    },
  },

  example: {
    steps: [
      {
        goal: 'An empty pattern finds nothing',
        code: 'function findAll(text, pattern) {\n  const found = [];\n  if (pattern.length === 0) return found;',
      },
      {
        goal: 'One step: how much of the pattern matches after one more character',
        code: '  const border = [0];\n  const step = (char, matched) => {\n    while (matched > 0 && char !== pattern[matched]) matched = border[matched - 1];\n    return char === pattern[matched] ? matched + 1 : 0;\n  };',
      },
      {
        goal: 'Run the pattern against itself to fill the table',
        code: '  for (let i = 1, length = 0; i < pattern.length; i += 1) {\n    length = step(pattern[i], length);\n    border.push(length);\n  }',
      },
      {
        goal: 'Run the same step over the text',
        code: '  for (let i = 0, matched = 0; i < text.length; i += 1) {\n    matched = step(text[i], matched);\n    if (matched === pattern.length) found.push(i - matched + 1);\n  }\n  return found;\n}',
      },
    ],
    cost: 'Time in proportion to the text plus the pattern, and memory for one number for each character of the pattern.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    while (matched > 0 && char !== pattern[matched]) matched = 0;', instead: '    while (matched > 0 && char !== pattern[matched]) matched = border[matched - 1];' },
      { wrong: '    if (matched === pattern.length) found.push(i - matched);', instead: '    if (matched === pattern.length) found.push(i - matched + 1);' },
    ],
  },

  write: {
    starter: "function findAll(text, pattern) {\n  // Return the position of every place where pattern starts in text, in order.\n  // Matches may overlap. An empty pattern finds nothing.\n  // First find, for each start of the pattern, the longest shorter start it also ends with.\n  // Then read the text once, and never go back in it.\n  return [];\n}\n",
    tests: [
      { name: 'one match', call: 'findAll', args: ['the cat sat', 'cat'], expected: [4] },
      { name: 'matches that overlap', call: 'findAll', args: ['aaaa', 'aa'], expected: [0, 1, 2] },
      { name: 'a match after a near one', call: 'findAll', args: ['aaab', 'aab'], expected: [1] },
      { name: 'no match', call: 'findAll', args: ['abc', 'd'], expected: [] },
      { name: 'an empty pattern', call: 'findAll', args: ['abc', ''], expected: [] },
      { name: 'a pattern longer than the text', call: 'findAll', args: ['ab', 'abc'], expected: [] },
      { name: 'it falls back more than once', call: 'findAll', args: ['aabaaabaaab', 'aabaaab'], expected: [0, 4] },
      { name: '200,000 characters, a long pattern, in time', call: 'findAll', args: [`${a(200_000)}b`, `${a(100_000)}b`], expected: [100_000] },
    ],
  },

  twist: {
    fn: 'repeatUnit',
    prompt: 'Write repeatUnit(text): return the shortest piece which, written over and over, gives the whole text. ababab gives ab. When no shorter piece does, return the text itself.',
    starter: 'function repeatUnit(text) {\n  // The table of the text tells you its period.\n  return text;\n}\n',
    driver: '',
    solution: lines(
      'function repeatUnit(text) {',
      '  const border = [0];',
      '  for (let i = 1, length = 0; i < text.length; i += 1) {',
      '    while (length > 0 && text[i] !== text[length]) length = border[length - 1];',
      '    if (text[i] === text[length]) length += 1;',
      '    border.push(length);',
      '  }',
      '  const period = text.length - border[border.length - 1];',
      '  return text.length % period === 0 ? text.slice(0, period) : text;',
      '}',
    ),
    tests: [
      { name: 'two letters, three times', call: 'repeatUnit', args: ['ababab'], expected: 'ab' },
      { name: 'one letter', call: 'repeatUnit', args: ['aaaa'], expected: 'a' },
      { name: 'nothing repeats', call: 'repeatUnit', args: ['abcab'], expected: 'abcab' },
      { name: 'a longer piece', call: 'repeatUnit', args: ['abaaba'], expected: 'aba' },
      { name: 'empty', call: 'repeatUnit', args: [''], expected: '' },
    ],
  },

  uses: 'The same idea, keeping what is still good after a mismatch, finds markers in a stream that arrives in pieces and searches logs for fixed strings.',
};
