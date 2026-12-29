// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// Three cheap items and many dear ones, so only a search that gives up early finishes.
const shelf = (count) => Array.from({ length: count }, (_, i) => (i < 3 ? i + 1 : 100));

export default {
  slug: 'backtracking',
  fn: 'bundles',
  title: 'Backtracking: try, undo, try the next',
  summary: 'Search every choice that could still work, and drop the rest early.',

  workBug: {
    story: 'A gift card page suggests sets of items that use the balance exactly. It built every possible set and then kept those with the right total. With a dozen items it was instant. With forty, the tab ran out of memory.',
    code: [
      'function bundles(prices, total) {',
      '  let sets = [[]];',
      '  prices.forEach((price, i) => {',
      '    sets = sets.concat(sets.map((set) => [...set, i]));',
      '  });',
      '  const sum = (set) => set.reduce((all, i) => all + prices[i], 0);',
      '  // Sets with earlier items come first.',
      '  const order = (a, b) => {',
      '    const at = a.findIndex((item, k) => item !== b[k]);',
      '    return a[at] - b[at];',
      '  };',
      '  return sets.filter((set) => sum(set) === total).sort(order);',
      '}',
    ].join('\n'),
    why: 'Each item doubles the number of sets, so forty items make about a million million of them.',
  },

  predict: {
    question: 'This version saves each answer as it finds it. The prices are 2, 3 and 5 and the total is 5. What does it return?',
    code: [
      'function bundles(prices, total) {',
      '  const found = [];',
      '  const chosen = [];',
      '  const search = (start, left) => {',
      '    if (left === 0) {',
      '      found.push(chosen);',
      '      return;',
      '    }',
      '    for (let i = start; i < prices.length; i += 1) {',
      '      if (prices[i] > left) continue;',
      '      chosen.push(i);',
      '      search(i + 1, left - prices[i]);',
      '      chosen.pop();',
      '    }',
      '  };',
      '  search(0, total);',
      '  return found;',
      '}',
    ].join('\n'),
    args: [[2, 3, 5], 5],
    options: ['[[0,1],[2]]', '[[],[]]', '[[2],[2]]'],
    answer: '[[],[]]',
    hint: 'Are the two saved answers two arrays, or one array saved twice?',
    because: 'Both entries are the same array, and by the end everything has been taken out of it again. Save a copy.',
  },

  // Each row: the step, then how many items are chosen and what is still to reach.
  trace: {
    legend: 'Prices 2, 3, 5 and a total of 5. Next step: {}',
    columns: ['Step', 'Items chosen', 'Still to reach'],
    asks: ['Items chosen afterwards', 'Still to reach afterwards'],
    words: ['the number chosen', 'what is left'],
    done: 'That is the whole search. It reached zero twice, and after each step back the state was as before.',
    rows: [['take item 0', 1, 3], ['take item 1', 2, 0], ['put back item 1', 1, 3], ['put back item 0', 0, 5], ['take item 1', 1, 2], ['put back item 1', 0, 5], ['take item 2', 1, 0], ['put back item 2', 0, 5]],
    run: () => {
      const prices = [2, 3, 5];
      const chosen = [];
      const rows = [];
      const row = (step, left) => rows.push([step, chosen.length, left]);
      const search = (start, left) => {
        if (left === 0) return;
        for (let i = start; i < prices.length; i += 1) {
          if (prices[i] > left) continue;
          chosen.push(i);
          row(`take item ${i}`, left - prices[i]);
          search(i + 1, left - prices[i]);
          chosen.pop();
          row(`put back item ${i}`, left);
        }
      };
      search(0, 5);
      return rows;
    },
  },

  example: {
    steps: [
      { goal: 'Keep the answers, and the items chosen so far', code: 'function bundles(prices, total) {\n  const found = [];\n  const chosen = [];' },
      { goal: 'Nothing left to reach: save a copy', code: '  const search = (start, left) => {\n    if (left === 0) {\n      found.push([...chosen]);\n      return;\n    }' },
      { goal: 'Try each later item that still fits, then take it out again', code: '    for (let i = start; i < prices.length; i += 1) {\n      if (prices[i] > left) continue;\n      chosen.push(i);\n      search(i + 1, left - prices[i]);\n      chosen.pop();\n    }\n  };' },
      { goal: 'Start with nothing chosen', code: '  search(0, total);\n  return found;\n}' },
    ],
    cost: 'Still exponential at worst. Dropping a choice that cannot fit cuts off every set built on it.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '      search(i, left - prices[i]);', instead: '      search(i + 1, left - prices[i]);' },
      { wrong: '    for (let i = 0; i < prices.length; i += 1) {', instead: '    for (let i = start; i < prices.length; i += 1) {' },
    ],
  },

  write: {
    starter: 'function bundles(prices, total) {\n  // Prices are whole numbers above zero. Return every set of items, each used once, that adds up\n  // to the total: a list of index lists. Indexes go smallest first, and sets that use earlier\n  // items are listed first.\n  return [];\n}\n',
    tests: [
      { name: 'two ways', call: 'bundles', args: [[2, 3, 5], 5], expected: [[0, 1], [2]] },
      { name: 'no way', call: 'bundles', args: [[4, 6], 5], expected: [] },
      { name: 'equal prices are different items', call: 'bundles', args: [[5, 5], 5], expected: [[0], [1]] },
      { name: 'each item only once', call: 'bundles', args: [[2], 4], expected: [] },
      { name: 'a total of zero', call: 'bundles', args: [[1], 0], expected: [[]] },
      { name: '40 items, most too dear, in time', call: 'bundles', args: [shelf(40), 6], expected: [[0, 1, 2]] },
    ],
  },

  twist: {
    fn: 'brackets',
    prompt: 'Write brackets(pairs): every way to arrange that many pairs of ( and ) so that they match, with ( tried first.',
    starter: 'function brackets(pairs) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function brackets(pairs) {',
      '  const found = [];',
      '  const build = (text, open, closed) => {',
      '    if (text.length === pairs * 2) {',
      '      found.push(text);',
      '      return;',
      '    }',
      "    if (open < pairs) build(`${text}(`, open + 1, closed);",
      "    if (closed < open) build(`${text})`, open, closed + 1);",
      '  };',
      "  build('', 0, 0);",
      '  return found;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'one pair', call: 'brackets', args: [1], expected: ['()'] },
      { name: 'three pairs', call: 'brackets', args: [3], expected: ['((()))', '(()())', '(())()', '()(())', '()()()'] },
      { name: 'no pairs', call: 'brackets', args: [0], expected: [''] },
    ],
  },

  uses: 'The same search lays out seating under rules, solves puzzles and generates every variant worth testing.',
};
