// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const chain = (count) => Array.from({ length: count }, (_, i) => ({ id: i + 1, parent: i }));
const flat = (count) => Array.from({ length: count }, (_, i) => ({ id: i + 1, parent: 0 }));
const upTo = (count) => Array.from({ length: count }, (_, i) => i + 1);

export default {
  slug: 'trees',
  fn: 'thread',
  title: 'Trees: walk replies without running out of stack',
  summary: 'Turn a flat list with parent ids into a thread, in one pass over the list and one walk.',

  workBug: {
    story: 'A comment thread arrives from the server as a flat list, each comment with the id of its parent. The page built the thread by asking, for every comment, which comments reply to it. Long discussions took seconds to open.',
    code: [
      'function thread(comments, parent = 0) {',
      '  return comments',
      '    .filter((comment) => comment.parent === parent)',
      '    .flatMap((comment) => [comment.id, ...thread(comments, comment.id)]);',
      '}',
    ].join('\n'),
    why: 'It reads the whole list once for every comment. It also calls itself once per level of replies, so a very long chain of replies overflows the stack.',
  },

  predict: {
    question: 'This version keeps its own stack. Comments 1 and 2 are both top level, and 1 comes first. What does it return?',
    code: [
      'function thread(comments) {',
      '  const replies = new Map();',
      '  for (const { id, parent } of comments) {',
      '    if (!replies.has(parent)) replies.set(parent, []);',
      '    replies.get(parent).push(id);',
      '  }',
      '  const stack = [...(replies.get(0) ?? [])];',
      '  const out = [];',
      '  while (stack.length) {',
      '    const id = stack.pop();',
      '    out.push(id);',
      '    stack.push(...(replies.get(id) ?? []));',
      '  }',
      '  return out;',
      '}',
    ].join('\n'),
    args: [[{ id: 1, parent: 0 }, { id: 2, parent: 0 }]],
    options: ['[1,2]', '[2,1]', '[1]'],
    answer: '[2,1]',
    hint: 'Which comment is on top of the stack first?',
    because: 'A stack gives back the last thing put in, so the last reply is shown first. Push the replies in reverse to show them in the order they arrived.',
  },

  // Each row: the comment shown, then its depth and how many wait on the stack.
  trace: {
    legend: 'The next comment shown is {}. Comment 1 has replies 3 and 4, comment 3 has reply 5, and comment 2 stands alone.',
    columns: ['Comment shown', 'Its depth', 'Still waiting on the stack'],
    asks: ['Its depth, starting at 0', 'Still waiting on the stack afterwards'],
    words: ['the depth', 'the number waiting'],
    done: 'That is the whole trace. A comment and all below it are shown before its next sibling.',
    rows: [[1, 0, 3], [3, 1, 3], [5, 2, 2], [4, 1, 1], [2, 0, 0]],
    run: () => {
      const replies = new Map([[0, [1, 2]], [1, [3, 4]], [3, [5]]]);
      const stack = [[2, 0], [1, 0]];
      const rows = [];
      while (stack.length) {
        const [id, depth] = stack.pop();
        for (const child of (replies.get(id) ?? []).toReversed()) stack.push([child, depth + 1]);
        rows.push([id, depth, stack.length]);
      }
      return rows;
    },
  },

  example: {
    steps: [
      { goal: 'Group the replies under their parent, reading the list once', code: 'function thread(comments) {\n  const replies = new Map();\n  for (const { id, parent } of comments) {\n    if (!replies.has(parent)) replies.set(parent, []);\n    replies.get(parent).push(id);\n  }' },
      { goal: 'Start with the top level, first one on top', code: '  const stack = (replies.get(0) ?? []).toReversed();\n  const out = [];' },
      { goal: 'Show one, then put its replies on top of what is waiting', code: '  while (stack.length) {\n    const id = stack.pop();\n    out.push(id);\n    const below = replies.get(id) ?? [];\n    for (let i = below.length - 1; i >= 0; i -= 1) stack.push(below[i]);\n  }\n  return out;\n}' },
    ],
    cost: 'One pass to group and one visit per comment. The stack lives in your own array, so depth costs only memory.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  const stack = replies.get(0) ?? [];', instead: '  const stack = (replies.get(0) ?? []).toReversed();' },
      { wrong: '    const id = stack.shift();', instead: '    const id = stack.pop();' },
    ],
  },

  write: {
    starter: 'function thread(comments) {\n  // Each comment is { id, parent }, with parent 0 at the top level. Return the ids in the order\n  // they are read: each comment, then all below it, then its next sibling.\n  return [];\n}\n',
    tests: [
      { name: 'replies come before the next comment', call: 'thread', args: [[{ id: 1, parent: 0 }, { id: 2, parent: 0 }, { id: 3, parent: 1 }, { id: 4, parent: 1 }, { id: 5, parent: 3 }]], expected: [1, 3, 5, 4, 2] },
      { name: 'the order of arrival is kept', call: 'thread', args: [[{ id: 1, parent: 0 }, { id: 2, parent: 0 }]], expected: [1, 2] },
      { name: 'a reply listed before its parent', call: 'thread', args: [[{ id: 2, parent: 1 }, { id: 1, parent: 0 }]], expected: [1, 2] },
      { name: 'a reply to a missing comment is left out', call: 'thread', args: [[{ id: 1, parent: 0 }, { id: 2, parent: 9 }]], expected: [1] },
      { name: 'no comments', call: 'thread', args: [[]], expected: [] },
      { name: '100,000 top level comments, in time', call: 'thread', args: [flat(100_000)], expected: upTo(100_000) },
      { name: '100,000 replies in one chain, in time', call: 'thread', args: [chain(100_000)], expected: upTo(100_000) },
    ],
  },

  twist: {
    fn: 'levels',
    prompt: 'Write levels(comments). Return a list for each depth: first the ids at the top level, then all the direct replies to those, and so on. Keep the order in which their parents appear.',
    starter: 'function levels(comments) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function levels(comments) {',
      '  const replies = new Map();',
      '  for (const { id, parent } of comments) {',
      '    if (!replies.has(parent)) replies.set(parent, []);',
      '    replies.get(parent).push(id);',
      '  }',
      '  const out = [];',
      '  let level = replies.get(0) ?? [];',
      '  while (level.length) {',
      '    out.push(level);',
      '    const next = [];',
      '    for (const id of level) for (const child of replies.get(id) ?? []) next.push(child);',
      '    level = next;',
      '  }',
      '  return out;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'three levels', call: 'levels', args: [[{ id: 1, parent: 0 }, { id: 2, parent: 0 }, { id: 3, parent: 2 }, { id: 4, parent: 1 }, { id: 5, parent: 4 }]], expected: [[1, 2], [4, 3], [5]] },
      { name: 'only top level', call: 'levels', args: [[{ id: 1, parent: 0 }, { id: 2, parent: 0 }]], expected: [[1, 2]] },
      { name: 'no comments', call: 'levels', args: [[]], expected: [] },
      { name: '100,000 top level comments, in time', call: 'levels', args: [flat(100_000)], expected: [upTo(100_000)] },
    ],
  },

  uses: 'The same walk renders nested menus, searches a folder tree and finds everything a deleted item takes with it.',
};
