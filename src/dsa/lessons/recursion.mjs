// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const lines = (...all) => all.join('\n');
// Comment i + 1 answers parents[i]; 0 is the top of the page. These two are too big to write out.
const chain = (count) => Array.from({ length: count }, (_, i) => i);
const ids = (count) => Array.from({ length: count }, (_, i) => i + 1);

export default {
  slug: 'recursion',
  fn: 'threadOrder',
  title: 'Recursion: what the call stack holds, and when to keep your own',
  summary: 'A function that calls itself is as deep as its data. Know the depth, or keep the list of work yourself.',

  workBug: {
    story: 'A support forum drew each thread with a function that called itself for every reply. Two people answered each other for a few thousand turns, and the page for that thread failed with a stack error for everyone who opened it.',
    code: lines(
      'function threadOrder(parents, parent = 0) {',
      '  const order = [];',
      '  parents.forEach((of, i) => {',
      '    if (of === parent) order.push(i + 1, ...threadOrder(parents, i + 1));',
      '  });',
      '  return order;',
      '}',
    ),
    why: 'Every call reads every comment again, and every level of replies is a call that has not returned yet. The first makes it slow and the second makes it fail.',
  },

  predict: {
    question: 'This version adds a comment after the call for its replies, not before. Comment 2 answers comment 1, and comment 3 answers comment 2. What does it return?',
    code: lines(
      'function threadOrder(parents, parent = 0) {',
      '  const order = [];',
      '  parents.forEach((of, i) => {',
      '    if (of === parent) order.push(...threadOrder(parents, i + 1), i + 1);',
      '  });',
      '  return order;',
      '}',
    ),
    args: [[0, 1, 2]],
    options: ['[1,2,3]', '[3,2,1]', '[1]'],
    answer: '[3,2,1]',
    hint: 'Which call finishes first, and what has been added by then?',
    because: 'Nothing is added for a comment until the call for its replies has returned, so the deepest reply is added first. Work done before the call runs on the way down, and work done after it runs on the way back up.',
  },

  trace: {
    legend: 'Step {} on the thread where 2 and 3 answer 1, and 4 answers 2',
    columns: ['Step', 'Comment taken', 'Waiting, next first'],
    asks: ['Comment taken', 'Waiting, next first'],
    words: ['which comment', 'what is waiting'],
    done: 'That is the whole walk: 1, 2, 4, 3. The list of waiting comments did the work of the call stack.',
    rows: [['1', 1, '2 3'], ['2', 2, '4 3'], ['3', 4, '3'], ['4', 3, 'nothing']],
    run: () => {
      const replies = [[1], [2, 3], [4], [], []];
      const todo = [...replies[0]];
      const rows = [];
      while (todo.length > 0) {
        const id = todo.pop();
        for (let i = replies[id].length - 1; i >= 0; i -= 1) todo.push(replies[id][i]);
        rows.push([String(rows.length + 1), id, [...todo].reverse().join(' ') || 'nothing']);
      }
      return rows;
    },
  },

  example: {
    steps: [
      {
        goal: 'Group the replies once, so no comment is looked for twice',
        code: 'function threadOrder(parents) {\n  const replies = Array.from({ length: parents.length + 1 }, () => []);\n  parents.forEach((parent, i) => replies[parent].push(i + 1));',
      },
      {
        goal: 'Keep your own list of what to visit, with the next one on top',
        code: '  const todo = [...replies[0]].reverse();\n  const order = [];',
      },
      {
        goal: 'Take one, record it, and put its replies on top, last one first',
        code: '  while (todo.length > 0) {\n    const id = todo.pop();\n    order.push(id);\n    const kids = replies[id];\n    for (let i = kids.length - 1; i >= 0; i -= 1) todo.push(kids[i]);\n  }\n  return order;\n}',
      },
    ],
    cost: 'Time and memory in proportion to the number of comments. However deep the thread, one function is on the call stack.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    const id = todo.shift();', instead: '    const id = todo.pop();' },
      { wrong: '    for (const kid of kids) todo.push(kid);', instead: '    for (let i = kids.length - 1; i >= 0; i -= 1) todo.push(kids[i]);' },
    ],
  },

  write: {
    starter: "function threadOrder(parents) {\n  // Comment i + 1 answers comment parents[i]. 0 means it starts a thread.\n  // A comment is always newer than the one it answers.\n  // Return the ids in reading order: each comment, then its replies, oldest first.\n  // A thread can be tens of thousands of replies deep.\n  return [];\n}\n",
    tests: [
      { name: 'one straight thread', call: 'threadOrder', args: [[0, 1, 2]], expected: [1, 2, 3] },
      { name: 'two replies, and one of them answered', call: 'threadOrder', args: [[0, 1, 1, 2]], expected: [1, 2, 4, 3] },
      { name: 'two threads keep their order', call: 'threadOrder', args: [[0, 0, 1, 2]], expected: [1, 3, 2, 4] },
      { name: 'a reply to the second reply', call: 'threadOrder', args: [[0, 1, 1, 3]], expected: [1, 2, 3, 4] },
      { name: 'no comments', call: 'threadOrder', args: [[]], expected: [] },
      { name: '30,000 replies deep', call: 'threadOrder', args: [chain(30_000)], expected: ids(30_000) },
      { name: '100,000 replies to one comment', call: 'threadOrder', args: [[0, ...Array(100_000).fill(1)]], expected: ids(100_001) },
    ],
  },

  twist: {
    fn: 'countReplies',
    prompt: 'Write countReplies(parents): for each comment, how many replies are under it at any depth. Return a list in id order. No function should call itself.',
    starter: 'function countReplies(parents) {\n  // A reply is always newer than the comment it answers. Which order visits children first?\n  return [];\n}\n',
    driver: '',
    solution: lines(
      'function countReplies(parents) {',
      '  const under = Array(parents.length + 1).fill(0);',
      '  // Newest first, so every reply to a comment is counted before the comment itself.',
      '  for (let id = parents.length; id >= 1; id -= 1) {',
      '    under[parents[id - 1]] += under[id] + 1;',
      '  }',
      '  return under.slice(1);',
      '}',
    ),
    tests: [
      { name: 'one straight thread', call: 'countReplies', args: [[0, 1, 2]], expected: [2, 1, 0] },
      { name: 'two replies, and one of them answered', call: 'countReplies', args: [[0, 1, 1, 2]], expected: [3, 1, 0, 0] },
      { name: 'two threads', call: 'countReplies', args: [[0, 0, 1, 2]], expected: [1, 1, 0, 0] },
      { name: 'no comments', call: 'countReplies', args: [[]], expected: [] },
      { name: '30,000 replies deep', call: 'countReplies', args: [chain(30_000)], expected: chain(30_000).reverse() },
    ],
  },

  uses: 'The same two moves, group the children once and keep your own list of work, walk file trees, menus, dependency graphs and any JSON whose depth somebody else chose.',
};
