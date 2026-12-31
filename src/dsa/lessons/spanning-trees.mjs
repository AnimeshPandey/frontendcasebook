// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const lines = (...all) => all.join('\n');
// Sites in one line, each linked to the next, listed from the far end. Too long to write out.
const line = (sites) => Array.from({ length: sites - 1 }, (_, i) => [sites - 2 - i, sites - 1 - i, 1]);

export default {
  slug: 'spanning-trees',
  fn: 'cheapestLinks',
  title: 'Spanning trees: connect every site for the least, and know what that does not give',
  summary: 'Take links cheapest first and skip any that would close a loop. The result connects everything, with no spare path.',

  workBug: {
    story: 'A planning tool priced the cabling between buildings on a campus. It grew one network from the first building, and for every new building it looked through every possible link for the cheapest one leading out. It was quick for one campus, and ran for minutes when a city sent in thousands of buildings.',
    code: lines(
      'function cheapestLinks(n, links) {',
      '  const joined = new Set([0]);',
      '  let total = 0;',
      '  while (joined.size < n) {',
      '    let best = null;',
      '    for (const [a, b, cost] of links) {',
      '      if (joined.has(a) !== joined.has(b) && (best === null || cost < best[2])) best = [a, b, cost];',
      '    }',
      '    if (best === null) return -1;',
      '    joined.add(best[0]).add(best[1]);',
      '    total += best[2];',
      '  }',
      '  return total;',
      '}',
    ),
    why: 'Every new building reads the whole list of links again, so the work grows with buildings times links.',
  },

  predict: {
    question: 'This version takes a link when one of its ends has not been used yet. The links are 0 to 1 for 1, 2 to 3 for 1, and 1 to 2 for 5. What does it return for four sites?',
    code: lines(
      'function cheapestLinks(n, links) {',
      '  const used = new Set();',
      '  let total = 0;',
      '  for (const [a, b, cost] of [...links].sort((x, y) => x[2] - y[2])) {',
      '    if (!used.has(a) || !used.has(b)) {',
      '      used.add(a).add(b);',
      '      total += cost;',
      '    }',
      '  }',
      '  return total;',
      '}',
    ),
    args: [4, [[0, 1, 1], [2, 3, 1], [1, 2, 5]]],
    options: ['7', '2', '-1'],
    answer: '2',
    hint: 'After the two cheap links, has every site been used? Are they all connected to each other?',
    because: 'The two cheap links use all four sites, so the link of 5 is refused. But they form two separate pairs. The question to ask is whether the two ends are already connected, and a set of used sites cannot answer it.',
  },

  trace: {
    legend: 'Step {} on four sites, taking links cheapest first',
    columns: ['Step', 'Cost considered', 'Total so far'],
    asks: ['Cost considered', 'Total so far'],
    words: ['which cost', 'the total'],
    done: 'The link of 3 added nothing, because its ends were already connected. The total is 7.',
    rows: [['1', 1, 1], ['2', 2, 3], ['3', 3, 3], ['4', 4, 7]],
    run: () => {
      const links = [[0, 1, 1], [1, 2, 2], [0, 2, 3], [2, 3, 4]];
      const parent = [0, 1, 2, 3];
      const find = (x) => (parent[x] === x ? x : find(parent[x]));
      let total = 0;
      return links.map(([a, b, cost], i) => {
        if (find(a) !== find(b)) {
          parent[find(a)] = find(b);
          total += cost;
        }
        return [String(i + 1), cost, total];
      });
    },
  },

  example: {
    steps: [
      {
        goal: 'Give every site its own group, and a way to ask which group a site is in',
        code: 'function cheapestLinks(n, links) {\n  const parent = Array.from({ length: n }, (_, i) => i);\n  const find = (x) => {\n    while (parent[x] !== x) {\n      parent[x] = parent[parent[x]];\n      x = parent[x];\n    }\n    return x;\n  };',
      },
      {
        goal: 'Look at the links cheapest first, and take one only when it joins two groups',
        code: '  let total = 0;\n  let groups = n;\n  for (const [a, b, cost] of [...links].sort((x, y) => x[2] - y[2])) {\n    const rootA = find(a);\n    const rootB = find(b);\n    if (rootA !== rootB) {\n      parent[rootA] = rootB;\n      total += cost;\n      groups -= 1;\n    }\n  }',
      },
      {
        goal: 'One group left means every site is connected',
        code: '  return groups === 1 ? total : -1;\n}',
      },
    ],
    cost: 'The sort takes most of the time: in proportion to the number of links times its logarithm. After it, each link is looked at once.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    if (a !== b) {', instead: '    if (rootA !== rootB) {' },
      { wrong: '  return total;', instead: '  return groups === 1 ? total : -1;' },
    ],
  },

  write: {
    starter: "function cheapestLinks(n, links) {\n  // Sites are numbered 0 to n - 1, and n is at least 1. Each link is [a, b, cost], and no cost is below 0.\n  // Return the least total cost that connects every site, or -1 if that cannot be done.\n  // There can be tens of thousands of sites.\n  return 0;\n}\n",
    tests: [
      { name: 'one site', call: 'cheapestLinks', args: [1, []], expected: 0 },
      { name: 'three sites in a ring', call: 'cheapestLinks', args: [3, [[0, 1, 4], [1, 2, 1], [0, 2, 2]]], expected: 3 },
      { name: 'two pairs and a bridge', call: 'cheapestLinks', args: [4, [[0, 1, 1], [2, 3, 1], [1, 2, 5]]], expected: 7 },
      { name: 'a site nobody can reach', call: 'cheapestLinks', args: [3, [[0, 1, 2]]], expected: -1 },
      { name: 'two links between the same pair', call: 'cheapestLinks', args: [2, [[0, 1, 9], [0, 1, 3]]], expected: 3 },
      { name: '30,000 sites in one line, in time', call: 'cheapestLinks', args: [30_000, line(30_000)], expected: 29_999 },
    ],
  },

  twist: {
    fn: 'costToFinish',
    prompt: 'Some sites are already cabled. Write costToFinish(n, links, built), where built is a list of [a, b] pairs that cost nothing more, and no cost is below 0. Return the least cost to connect the rest, or -1.',
    starter: 'function costToFinish(n, links, built) {\n  // What should the groups look like before the first new link is considered?\n  return 0;\n}\n',
    driver: '',
    solution: lines(
      'function costToFinish(n, links, built) {',
      '  const parent = Array.from({ length: n }, (_, i) => i);',
      '  const find = (x) => {',
      '    while (parent[x] !== x) {',
      '      parent[x] = parent[parent[x]];',
      '      x = parent[x];',
      '    }',
      '    return x;',
      '  };',
      '  let groups = n;',
      '  const join = (a, b) => {',
      '    const rootA = find(a);',
      '    const rootB = find(b);',
      '    if (rootA === rootB) return false;',
      '    parent[rootA] = rootB;',
      '    groups -= 1;',
      '    return true;',
      '  };',
      '  // What is built is joined first, so it is never paid for again.',
      '  for (const [a, b] of built) join(a, b);',
      '  let total = 0;',
      '  for (const [a, b, cost] of [...links].sort((x, y) => x[2] - y[2])) if (join(a, b)) total += cost;',
      '  return groups === 1 ? total : -1;',
      '}',
    ),
    tests: [
      { name: 'nothing built', call: 'costToFinish', args: [3, [[0, 1, 4], [1, 2, 1], [0, 2, 2]], []], expected: 3 },
      { name: 'all built', call: 'costToFinish', args: [3, [[0, 2, 2]], [[0, 1], [1, 2]]], expected: 0 },
      { name: 'the cheap link is no longer needed', call: 'costToFinish', args: [3, [[0, 1, 1], [1, 2, 8]], [[0, 1]]], expected: 8 },
      { name: 'still unreachable', call: 'costToFinish', args: [4, [[0, 1, 1]], [[1, 2]]], expected: -1 },
      { name: '30,000 sites, half built', call: 'costToFinish', args: [30_000, line(30_000), Array.from({ length: 14_999 }, (_, i) => [i, i + 1])], expected: 15_000 },
    ],
  },

  uses: 'The same method, cheapest first and skip what joins nothing new, plans cable, pipe and road layouts and groups points that sit close together.',
};
