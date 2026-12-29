// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const nested = (depth) => '('.repeat(depth) + ')'.repeat(depth);
const words = (count) => Array.from({ length: count }, (_, i) => `w${i}`);

export default {
  slug: 'stacks',
  fn: 'unbalanced',
  title: 'Stacks: remember what is still open',
  summary: 'Match brackets, undo and redo, and walk deep structures without recursion.',

  workBug: {
    story: 'A template editor underlines the first bracket that does not match, as you type. It removed matching pairs again and again until nothing changed. On a large generated template each key press froze the editor.',
    code: [
      'function unbalanced(text) {',
      "  const left = [...text].map((char, at) => ({ char, at })).filter((b) => '()[]{}'.includes(b.char));",
      '  for (let i = 1; i < left.length; i += 1) {',
      "    const kind = ')]}'.indexOf(left[i].char);",
      "    if (kind >= 0 && left[i - 1].char === '([{'[kind]) {",
      '      left.splice(i - 1, 2);',
      '      i = 0;',
      '    }',
      '  }',
      "  const closer = left.find((b) => ')]}'.includes(b.char));",
      '  return closer?.at ?? left[0]?.at ?? -1;',
      '}',
    ].join('\n'),
    why: 'After each pair it removes, it starts again from the beginning. Deep nesting makes it read almost the whole list once for every pair.',
  },

  predict: {
    question: 'This version counts how many brackets are open. What does unbalanced of "([)]" return?',
    code: [
      'function unbalanced(text) {',
      '  let depth = 0;',
      '  for (let at = 0; at < text.length; at += 1) {',
      "    if ('([{'.includes(text[at])) depth += 1;",
      "    if (')]}'.includes(text[at])) depth -= 1;",
      '    if (depth < 0) return at;',
      '  }',
      '  return depth === 0 ? -1 : 0;',
      '}',
    ].join('\n'),
    args: ['([)]'],
    options: ['-1', '2', '3'],
    answer: '-1',
    hint: 'What does the count know about which bracket is open?',
    because: 'Two open and two close, so the count ends at zero and it reports no problem. A count knows how many are open and not which one is newest. The right answer is 2.',
  },

  // Each row: the character read, then how many brackets are open and where the newest one is.
  trace: {
    legend: 'The next character is {}',
    columns: ['Next character', 'Brackets open', 'Newest open one at'],
    asks: ['Brackets open', 'Position of the newest open one'],
    words: ['the number of open brackets', 'the position of the newest one'],
    done: 'That is the whole trace. The brace at position 0 was never closed, so the answer is 0.',
    rows: [['{', 1, 0], ['[', 2, 1], ['(', 3, 2], [')', 2, 1], ['(', 3, 4], [')', 2, 1], [']', 1, 0]],
    run: () => {
      const text = '{[()()]';
      const open = [];
      return [...text].map((char, at) => {
        if ('([{'.includes(char)) open.push(at);
        else open.pop();
        return [char, open.length, open[open.length - 1]];
      });
    },
  },

  example: {
    steps: [
      { goal: 'Keep the positions of the brackets still open', code: 'function unbalanced(text) {\n  const open = [];' },
      { goal: 'Read one character at a time', code: '  for (let at = 0; at < text.length; at += 1) {\n    const char = text[at];' },
      { goal: 'An opening bracket goes on top', code: "    if ('([{'.includes(char)) open.push(at);" },
      { goal: 'A closing bracket must match the top one', code: "    const kind = ')]}'.indexOf(char);\n    if (kind >= 0 && text[open.pop()] !== '([{'[kind]) return at;\n  }" },
      { goal: 'Anything left was never closed', code: '  return open[0] ?? -1;\n}' },
    ],
    cost: 'Each bracket is put on the stack at most once and taken off at most once.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "    if (kind >= 0 && open.pop() !== '([{'[kind]) return at;", instead: "    if (kind >= 0 && text[open.pop()] !== '([{'[kind]) return at;" },
      { wrong: '  return open.pop() ?? -1;', instead: '  return open[0] ?? -1;' },
    ],
  },

  write: {
    starter: 'function unbalanced(text) {\n  // Return the position of the first closing bracket that does not match, or else of the\n  // first bracket left open, or -1. The brackets are ( ) [ ] { }.\n  return -1;\n}\n',
    tests: [
      { name: 'everything matches', call: 'unbalanced', args: ['(a[b]{c})'], expected: -1 },
      { name: 'two kinds crossed', call: 'unbalanced', args: ['([)]'], expected: 2 },
      { name: 'one closing bracket too many', call: 'unbalanced', args: ['())'], expected: 2 },
      { name: 'two left open', call: 'unbalanced', args: ['(('], expected: 0 },
      { name: 'no text', call: 'unbalanced', args: [''], expected: -1 },
      { name: '100,000 brackets deep, in time', call: 'unbalanced', args: [nested(100_000)], expected: -1 },
    ],
  },

  twist: {
    fn: 'replay',
    prompt: "Write replay(actions). Each action is a word to type, 'undo' or 'redo'. Return the words on screen at the end. A new word after an undo throws away what could be redone.",
    starter: 'function replay(actions) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function replay(actions) {',
      '  const done = [];',
      '  const undone = [];',
      '  for (const action of actions) {',
      "    if (action === 'undo') {",
      '      if (done.length) undone.push(done.pop());',
      "    } else if (action === 'redo') {",
      '      if (undone.length) done.push(undone.pop());',
      '    } else {',
      '      done.push(action);',
      '      undone.length = 0;',
      '    }',
      '  }',
      '  return done;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'undo the last word', call: 'replay', args: [['a', 'b', 'undo']], expected: ['a'] },
      { name: 'redo brings it back', call: 'replay', args: [['a', 'b', 'undo', 'undo', 'redo']], expected: ['a'] },
      { name: 'typing forgets what was undone', call: 'replay', args: [['a', 'b', 'undo', 'c', 'redo']], expected: ['a', 'c'] },
      { name: 'nothing to undo or redo', call: 'replay', args: [['undo', 'redo']], expected: [] },
      { name: '100,000 words and 50,000 undos', call: 'replay', args: [[...words(100_000), ...Array(50_000).fill('undo')]], expected: words(50_000) },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'tidy',
    prompt: 'path is a file path that starts with /. Its parts are separated by one or more slashes. A part of . means stay here, and a part of .. means go up one folder, which at the root does nothing. Return the shortest path to the same place, starting with / and with no slash at the end unless the path is just /. There can be 200,000 parts.',
    starter: 'function tidy(path) {\n  \n}\n',
    solution: [
      'function tidy(path) {',
      '  const kept = [];',
      '  for (const part of path.split(\'/\')) {',
      '    if (part === \'..\') kept.pop();',
      '    else if (part !== \'\' && part !== \'.\') kept.push(part);',
      '  }',
      '  return `/${kept.join(\'/\')}`;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'the root', call: 'tidy', args: ['/'], expected: '/' },
      { name: 'up one', call: 'tidy', args: ['/a/b/../c'], expected: '/a/c' },
      { name: 'dots and double slashes', call: 'tidy', args: ['/a/./b//c/'], expected: '/a/b/c' },
      { name: 'above the root', call: 'tidy', args: ['/../..'], expected: '/' },
      { name: 'all the way back', call: 'tidy', args: ['/a/b/c/../../..'], expected: '/' },
      { name: 'three dots is a name', call: 'tidy', args: ['/.../..a'], expected: '/.../..a' },
      { name: '200,000 parts, in time', call: 'tidy', args: ['/' + 'a/'.repeat(100_000) + '../'.repeat(99_999) + 'z'], expected: '/a/z' },
    ],
  },

  uses: 'The same shape checks brackets and tags, keeps undo history and walks a deep tree without recursion.',
};
