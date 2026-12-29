// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// Every link joins item 0 to a new one, which builds one long chain unless the paths are shortened.
const star = (count) => Array.from({ length: count - 1 }, (_, i) => [0, i + 1]);
// The same links with the new item first, for code that hangs the second root under the first.
const reversed = (count) => star(count).map(([a, b]) => [b, a]);
const down = (count) => Array.from({ length: count - 1 }, (_, i) => count - 1 - i);

export default {
  slug: 'union-find',
  fn: 'groupsAfter',
  title: 'Union find: which things are connected',
  summary: 'Merge groups as links arrive and ask which group anything is in.',

  workBug: {
    story: 'A support tool groups accounts that share a device or an address, one link at a time. Each account held a group number, and joining two groups renumbered every member of one. After a large import the job ran for hours.',
    code: [
      'function groupsAfter(count, links) {',
      '  const group = Array.from({ length: count }, (_, i) => i);',
      '  let groups = count;',
      '  return links.map(([a, b]) => {',
      '    const from = group[a];',
      '    const to = group[b];',
      '    if (from !== to) {',
      '      for (let i = 0; i < count; i += 1) {',
      '        if (group[i] === from) group[i] = to;',
      '      }',
      '      groups -= 1;',
      '    }',
      '    return groups;',
      '  });',
      '}',
    ].join('\n'),
    why: 'Every join reads all the accounts, so the work grows with accounts times links.',
  },

  predict: {
    question: 'This version links the two items themselves. There are three items, and the links are 0 with 1, 0 with 2, then 1 with 2. What does it return?',
    code: [
      'function groupsAfter(count, links) {',
      '  const parent = Array.from({ length: count }, (_, i) => i);',
      '  const find = (x) => {',
      '    while (parent[x] !== x) x = parent[x];',
      '    return x;',
      '  };',
      '  let groups = count;',
      '  return links.map(([a, b]) => {',
      '    if (find(a) !== find(b)) {',
      '      parent[a] = b;',
      '      groups -= 1;',
      '    }',
      '    return groups;',
      '  });',
      '}',
    ].join('\n'),
    args: [3, [[0, 1], [0, 2], [1, 2]]],
    options: ['[2,1,1]', '[2,1,0]', '[2,2,1]'],
    answer: '[2,1,0]',
    hint: 'What happens to the first link when 0 is given a second parent?',
    because: 'Pointing 0 at 2 drops its link to 1, so the third link seems new and the count reaches zero groups. Join the root of one group to the root of the other.',
  },

  // Each row: the link, then the groups left and the root of the first item.
  trace: {
    legend: 'There are five items. The next link is {}',
    columns: ['Next link', 'Groups left', "Root of the link's first item"],
    asks: ['Groups left', "Root of the link's first item afterwards"],
    words: ['the number of groups', 'the root'],
    done: 'That is the whole trace. The fourth link joined nothing, because both ends already had one root.',
    rows: [['0 with 1', 4, 1], ['2 with 3', 3, 3], ['1 with 3', 2, 3], ['0 with 2', 2, 3], ['3 with 4', 1, 4]],
    run: () => {
      const parent = [0, 1, 2, 3, 4];
      const find = (x) => { while (parent[x] !== x) x = parent[x]; return x; };
      let groups = 5;
      return [[0, 1], [2, 3], [1, 3], [0, 2], [3, 4]].map(([a, b]) => {
        if (find(a) !== find(b)) { parent[find(a)] = find(b); groups -= 1; }
        return [`${a} with ${b}`, groups, find(a)];
      });
    },
  },

  example: {
    steps: [
      { goal: 'Each item starts as the root of its own group', code: 'function groupsAfter(count, links) {\n  const parent = Array.from({ length: count }, (_, i) => i);' },
      { goal: 'Walk up to the root, shortening the path on the way', code: '  const find = (x) => {\n    while (parent[x] !== x) {\n      parent[x] = parent[parent[x]];\n      x = parent[x];\n    }\n    return x;\n  };' },
      { goal: 'Join two groups by their roots, and only when the roots differ', code: '  let groups = count;\n  return links.map(([a, b]) => {\n    const rootA = find(a);\n    const rootB = find(b);\n    if (rootA !== rootB) {\n      parent[rootA] = rootB;\n      groups -= 1;\n    }\n    return groups;\n  });\n}' },
    ],
    cost: 'With the paths shortened as they are walked, each link stays cheap however many there are. Also hanging the smaller tree under the larger brings the cost close to constant.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '      parent[a] = rootB;', instead: '      parent[rootA] = rootB;' },
      { wrong: '    if (a !== b) {', instead: '    if (rootA !== rootB) {' },
    ],
  },

  write: {
    starter: 'function groupsAfter(count, links) {\n  // Items are numbered from 0 to count - 1. Each link [a, b] connects two of them.\n  // Return the number of separate groups after each link.\n  return [];\n}\n',
    tests: [
      { name: 'one link that joins nothing', call: 'groupsAfter', args: [3, [[0, 1], [0, 2], [1, 2]]], expected: [2, 1, 1] },
      { name: 'two groups that stay apart', call: 'groupsAfter', args: [4, [[0, 1], [2, 3]]], expected: [3, 2] },
      { name: 'the same link twice', call: 'groupsAfter', args: [2, [[0, 1], [1, 0]]], expected: [1, 1] },
      { name: 'an item linked to itself', call: 'groupsAfter', args: [2, [[1, 1]]], expected: [2] },
      { name: 'no links', call: 'groupsAfter', args: [3, []], expected: [] },
      { name: '100,000 items in one chain, in time', call: 'groupsAfter', args: [100_000, star(100_000)], expected: down(100_000) },
      { name: 'the same chain linked the other way, in time', call: 'groupsAfter', args: [100_000, reversed(100_000)], expected: down(100_000) },
    ],
  },

  twist: {
    fn: 'extraLinks',
    prompt: 'Write extraLinks(count, links): the links that connected nothing new, in the order given.',
    starter: 'function extraLinks(count, links) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function extraLinks(count, links) {',
      '  const parent = Array.from({ length: count }, (_, i) => i);',
      '  const find = (x) => {',
      '    while (parent[x] !== x) {',
      '      parent[x] = parent[parent[x]];',
      '      x = parent[x];',
      '    }',
      '    return x;',
      '  };',
      '  return links.filter(([a, b]) => {',
      '    const rootA = find(a);',
      '    const rootB = find(b);',
      '    if (rootA === rootB) return true;',
      '    parent[rootA] = rootB;',
      '    return false;',
      '  });',
      '}',
    ].join('\n'),
    tests: [
      { name: 'a triangle', call: 'extraLinks', args: [3, [[0, 1], [1, 2], [2, 0]]], expected: [[2, 0]] },
      { name: 'a repeat', call: 'extraLinks', args: [2, [[0, 1], [0, 1]]], expected: [[0, 1]] },
      { name: 'nothing extra', call: 'extraLinks', args: [3, [[0, 1], [1, 2]]], expected: [] },
      { name: '100,000 items and one extra link, in time', call: 'extraLinks', args: [100_000, [...star(100_000), [1, 2]]], expected: [[1, 2]] },
      { name: 'the other way round, in time', call: 'extraLinks', args: [100_000, [...reversed(100_000), [1, 2]]], expected: [[1, 2]] },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'people',
    prompt: 'signups is a list of sign ups, and each one is a list of email addresses. Two sign ups that share an address belong to the same person, and so on through others. For each sign up, return the position, counted from 0, of the earliest sign up of the same person. There can be 100,000 sign ups, all one person through a long chain.',
    starter: 'function people(signups) {\n  \n}\n',
    solution: [
      'function people(signups) {',
      '  const parent = signups.map((_, i) => i);',
      '  const root = (i) => {',
      '    while (parent[i] !== i) {',
      '      parent[i] = parent[parent[i]];',
      '      i = parent[i];',
      '    }',
      '    return i;',
      '  };',
      '  const first = new Map(); // address -> the first sign up that used it',
      '  signups.forEach((addresses, i) => {',
      '    for (const address of addresses) {',
      '      if (!first.has(address)) {',
      '        first.set(address, i);',
      '        continue;',
      '      }',
      '      const a = root(first.get(address));',
      '      const b = root(i);',
      '      parent[Math.max(a, b)] = Math.min(a, b); // the earlier sign up stays the root',
      '    }',
      '  });',
      '  return signups.map((_, i) => root(i));',
      '}',
    ].join('\n'),
    tests: [
      { name: 'no sign ups', call: 'people', args: [[]], expected: [] },
      { name: 'two strangers', call: 'people', args: [[['a'], ['b']]], expected: [0, 1] },
      { name: 'the third joins both', call: 'people', args: [[['a'], ['b'], ['b', 'a']]], expected: [0, 0, 0] },
      { name: 'two people', call: 'people', args: [[['a', 'b'], ['c'], ['d', 'c'], ['e', 'b']]], expected: [0, 1, 1, 0] },
      { name: 'no address joins nothing', call: 'people', args: [[[], ['a'], []]], expected: [0, 1, 2] },
      { name: 'a chain of 100,000, in time', call: 'people', args: [Array.from({ length: 100_000 }, (_, i) => [`m${100_000 - i}`, `m${99_999 - i}`])], expected: new Array(100_000).fill(0) },
    ],
  },

  uses: 'The same structure groups duplicate records, finds loops while building a network and merges shapes that touch.',
};
