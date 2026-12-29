// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// Half the tracks go after the one just added, and half go into the middle. Inserting near an end
// is not enough: some engines then move only the few items on that side.
const busy = (count) => Array.from({ length: count }, (_, i) => [i + 1, i < count / 2 ? i : count / 4]);
const busyOrder = (count) => {
  const half = count / 2;
  const middle = count / 4;
  return [
    ...Array.from({ length: middle }, (_, i) => i + 1),
    ...Array.from({ length: half }, (_, i) => count - i),
    ...Array.from({ length: half - middle }, (_, i) => middle + i + 1),
  ];
};
const counting = (count) => Array.from({ length: count }, (_, i) => i + 1);

export default {
  slug: 'linked-list',
  fn: 'playOrder',
  title: 'Linked list: insert without moving the rest',
  summary: 'Keep "what comes next" for each item, so a change in the middle touches two entries.',

  workBug: {
    story: 'A playlist editor saved each change as "put this track after that one" and rebuilt the order by finding the track in an array and splicing. With a long imported history, opening the playlist froze the page.',
    code: [
      'function playOrder(inserts) {',
      '  const order = [];',
      '  for (const [id, after] of inserts) {',
      '    order.splice(order.indexOf(after) + 1, 0, id);',
      '  }',
      '  return order;',
      '}',
    ].join('\n'),
    why: 'Every change searches the array for a track and then shifts everything behind it.',
  },

  predict: {
    question: 'This version keeps the first track in a variable. It adds 1 at the front, 2 after 1, then 3 at the front. What does it return?',
    code: [
      'function playOrder(inserts) {',
      '  const next = new Map();',
      '  let head = 0;',
      '  for (const [id, after] of inserts) {',
      '    if (after === 0) {',
      '      next.set(id, 0);',
      '      head = id;',
      '    } else {',
      '      next.set(id, next.get(after));',
      '      next.set(after, id);',
      '    }',
      '  }',
      '  const order = [];',
      '  for (let id = head; id !== 0; id = next.get(id)) order.push(id);',
      '  return order;',
      '}',
    ].join('\n'),
    args: [[[1, 0], [2, 1], [3, 0]]],
    options: ['[3,1,2]', '[3]', '[1,2,3]'],
    answer: '[3]',
    hint: 'What does the new first track point at?',
    because: 'It points at nothing, so the old first track and everything after it is lost. A new track must point at whatever followed the place it goes into, the front included.',
  },

  // Each row: the change, then the track after the new one and the place of the new one.
  trace: {
    legend: 'The next change puts track {}',
    columns: ['Change', 'Track after the new one', 'Place of the new one'],
    asks: ['Track after the new one, or 0 for none', 'Place of the new one, counting from 1'],
    words: ['the track after it', 'its place'],
    done: 'That is the whole trace. The list ends as 4, 1, 3, 5, 2, and no change moved another track.',
    rows: [['1 at the front', 0, 1], ['2 after 1', 0, 2], ['3 after 1', 2, 2], ['4 at the front', 1, 1], ['5 after 3', 2, 4]],
    run: () => {
      const next = new Map([[0, 0]]);
      return [[1, 0], [2, 1], [3, 1], [4, 0], [5, 3]].map(([id, after]) => {
        next.set(id, next.get(after));
        next.set(after, id);
        let place = 1;
        for (let at = next.get(0); at !== id; at = next.get(at)) place += 1;
        return [after === 0 ? `${id} at the front` : `${id} after ${after}`, next.get(id), place];
      });
    },
  },

  example: {
    steps: [
      { goal: 'Entry 0 stands before the first track, so the front needs no special case', code: 'function playOrder(inserts) {\n  const next = new Map([[0, 0]]);' },
      { goal: 'The new track takes over what followed, then the one before points at it', code: '  for (const [id, after] of inserts) {\n    next.set(id, next.get(after));\n    next.set(after, id);\n  }' },
      { goal: 'Walk the chain once to read the order', code: '  const order = [];\n  for (let id = next.get(0); id !== 0; id = next.get(id)) order.push(id);\n  return order;\n}' },
    ],
    cost: 'Each change sets two entries, and reading the order visits each track once.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    next.set(after, next.get(id));', instead: '    next.set(after, id);' },
      { wrong: '  for (let id = next.get(0); id !== 0; id = next.get(id)) order.unshift(id);', instead: '  for (let id = next.get(0); id !== 0; id = next.get(id)) order.push(id);' },
    ],
  },

  write: {
    starter: 'function playOrder(inserts) {\n  // Each change [id, after] puts a new track after another one. An after of 0 means at the front.\n  // Ids are different whole numbers above 0. Return the ids in playing order.\n  return [];\n}\n',
    tests: [
      { name: 'one after another', call: 'playOrder', args: [[[1, 0], [2, 1], [3, 2]]], expected: [1, 2, 3] },
      { name: 'into the middle', call: 'playOrder', args: [[[1, 0], [2, 1], [3, 1]]], expected: [1, 3, 2] },
      { name: 'at the front', call: 'playOrder', args: [[[1, 0], [2, 0]]], expected: [2, 1] },
      { name: 'front, then middle', call: 'playOrder', args: [[[1, 0], [2, 1], [3, 0], [4, 3]]], expected: [3, 4, 1, 2] },
      { name: 'no changes', call: 'playOrder', args: [[]], expected: [] },
      { name: '300,000 tracks added in two places, in time', call: 'playOrder', args: [busy(300_000)], expected: busyOrder(300_000) },
    ],
  },

  twist: {
    fn: 'reverse',
    prompt: 'Write reverse(head): turn a linked list around by changing where each node points, and return the new first node.',
    starter: 'function reverse(head) {\n  // Each node is { value, next }, and the last one has a next of null.\n  return head;\n}\n',
    driver: [
      'function reverseValues(values) {',
      '  let head = null;',
      '  for (let i = values.length - 1; i >= 0; i -= 1) head = { value: values[i], next: head };',
      '  const out = [];',
      '  for (let node = reverse(head); node; node = node.next) out.push(node.value);',
      '  return out;',
      '}',
    ].join('\n'),
    solution: [
      'function reverse(head) {',
      '  let done = null;',
      '  while (head) {',
      '    const rest = head.next;',
      '    head.next = done;',
      '    done = head;',
      '    head = rest;',
      '  }',
      '  return done;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'three values', call: 'reverseValues', args: [[1, 2, 3]], expected: [3, 2, 1] },
      { name: 'one value', call: 'reverseValues', args: [[7]], expected: [7] },
      { name: 'no values', call: 'reverseValues', args: [[]], expected: [] },
      { name: '200,000 values', call: 'reverseValues', args: [counting(200_000)], expected: counting(200_000).reverse() },
    ],
  },

  uses: 'The same idea keeps undo history, a queue you can edit in the middle and the order of a least recently used cache.',
};
