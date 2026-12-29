// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// Ids are text, as most real ones are.
const customers = (count) => Array.from({ length: count }, (_, i) => ({ id: `c${i}`, name: `n${i}` }));
const backwards = (count) => Array.from({ length: count }, (_, i) => ({ id: i, customerId: `c${count - 1 - i}` }));
const spent = (count) => Array.from({ length: count }, (_, i) => ({ customerId: `c${count - 1 - i}`, amount: 1 }));

export default {
  slug: 'maps-and-sets',
  fn: 'namesFor',
  title: 'Maps and sets: stop searching the same list',
  summary: 'Build an index once, then look each thing up without reading the list again.',

  workBug: {
    story: 'An orders page shows the customer name on each row. It searched the whole customer list for every order. It was fine in review with 30 of each, and the export for a large account never finished.',
    code: [
      'function namesFor(orders, customers) {',
      '  return orders.map((order) => customers.find((customer) => customer.id === order.customerId)?.name ?? null);',
      '}',
    ].join('\n'),
    why: 'Each order reads the customer list from the start, so twice the data is four times the work.',
  },

  predict: {
    question: 'A rewrite keeps the names in a plain object. The customer record has the id 7, a number. The order carries it as text. The old code returned null. What does this return?',
    code: [
      'function namesFor(orders, customers) {',
      '  const byId = {};',
      '  for (const customer of customers) byId[customer.id] = customer.name;',
      '  return orders.map((order) => byId[order.customerId] ?? null);',
      '}',
    ].join('\n'),
    args: [[{ id: 1, customerId: '7' }], [{ id: 7, name: 'Ana' }]],
    options: ['["Ana"]', '[null]', '["7"]'],
    answer: '["Ana"]',
    hint: 'What type is the key once it is in a plain object?',
    because: 'A plain object turns the number 7 into the text "7", so the two now match. The rewrite changed what the page shows, and no error told anyone.',
  },

  // Each row: the id that arrives, then the size of the set and the repeats so far.
  trace: {
    legend: 'The next id is {}',
    columns: ['Next id', 'Ids in the set', 'Repeats so far'],
    asks: ['Ids in the set', 'Repeats so far'],
    words: ['the number of ids in the set', 'the number of repeats'],
    done: 'That is the whole trace. Five ids arrived, three were different and two were repeats.',
    rows: [[5, 1, 0], [9, 2, 0], [2, 3, 0], [9, 3, 1], [5, 3, 2]],
    run: () => {
      const seen = new Set();
      let repeats = 0;
      return [5, 9, 2, 9, 5].map((id) => {
        if (seen.has(id)) repeats += 1;
        seen.add(id);
        return [id, seen.size, repeats];
      });
    },
  },

  example: {
    steps: [
      { goal: 'Make an index from id to name', code: 'function namesFor(orders, customers) {\n  const byId = new Map();' },
      { goal: 'Read the customers once', code: '  for (const customer of customers) {\n    byId.set(customer.id, customer.name);\n  }' },
      { goal: 'Look each order up', code: '  return orders.map((order) => byId.get(order.customerId) ?? null);\n}' },
    ],
    cost: 'One pass over the customers and one over the orders.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  const byId = {};', instead: '  const byId = new Map();' },
      { wrong: '  return orders.map((order) => byId.get(order.id) ?? null);', instead: '  return orders.map((order) => byId.get(order.customerId) ?? null);' },
    ],
  },

  write: {
    starter: 'function namesFor(orders, customers) {\n  // Return the customer name for each order, in order, or null. Ids match only if they have the same type.\n  return [];\n}\n',
    tests: [
      { name: 'one order', call: 'namesFor', args: [[{ id: 1, customerId: 7 }], [{ id: 7, name: 'Ana' }]], expected: ['Ana'] },
      { name: 'the same customer twice', call: 'namesFor', args: [[{ id: 1, customerId: 2 }, { id: 2, customerId: 2 }], [{ id: 2, name: 'Bo' }]], expected: ['Bo', 'Bo'] },
      { name: 'a customer who is not in the list', call: 'namesFor', args: [[{ id: 1, customerId: 9 }], [{ id: 7, name: 'Ana' }]], expected: [null] },
      { name: 'no orders', call: 'namesFor', args: [[], [{ id: 7, name: 'Ana' }]], expected: [] },
      { name: 'text does not match a number', call: 'namesFor', args: [[{ id: 1, customerId: '7' }], [{ id: 7, name: 'Ana' }]], expected: [null] },
      { name: '100,000 orders, in time', call: 'namesFor', args: [backwards(100_000), customers(100_000)], expected: customers(100_000).map((c) => c.name).reverse() },
    ],
  },

  twist: {
    fn: 'spendByCustomer',
    prompt: 'Write spendByCustomer(orders). Each order has a customerId and an amount. Return one [customerId, total] pair for each customer, in the order each first appears.',
    starter: 'function spendByCustomer(orders) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function spendByCustomer(orders) {',
      '  const totals = new Map();',
      '  for (const { customerId, amount } of orders) {',
      '    totals.set(customerId, (totals.get(customerId) ?? 0) + amount);',
      '  }',
      '  return [...totals];',
      '}',
    ].join('\n'),
    tests: [
      { name: 'adds up each customer', call: 'spendByCustomer', args: [[{ customerId: 2, amount: 5 }, { customerId: 1, amount: 3 }, { customerId: 2, amount: 4 }]], expected: [[2, 9], [1, 3]] },
      { name: 'an id that every object has already', call: 'spendByCustomer', args: [[{ customerId: 'constructor', amount: 5 }]], expected: [['constructor', 5]] },
      { name: 'no orders', call: 'spendByCustomer', args: [[]], expected: [] },
      { name: '100,000 customers, in time', call: 'spendByCustomer', args: [spent(100_000)], expected: spent(100_000).map((o) => [o.customerId, o.amount]) },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'repeats',
    prompt: 'Payment requests are [key, at] pairs, with at in seconds and in rising order. A request is a repeat if one with the same key was accepted less than ttl seconds before it. Every request that is not a repeat is accepted. Return true for each repeat and false for each accepted request. A key may be a number or a string, and 1 and \'1\' are different keys. There can be 200,000 requests.',
    starter: 'function repeats(requests, ttl) {\n  \n}\n',
    solution: [
      'function repeats(requests, ttl) {',
      '  const accepted = new Map(); // key -> when it was last accepted',
      '  return requests.map(([key, at]) => {',
      '    const last = accepted.get(key);',
      '    if (last !== undefined && at - last < ttl) return true;',
      '    accepted.set(key, at);',
      '    return false;',
      '  });',
      '}',
    ].join('\n'),
    tests: [
      { name: 'no requests', call: 'repeats', args: [[], 60], expected: [] },
      { name: 'sent twice', call: 'repeats', args: [[['a', 0], ['a', 10]], 60], expected: [false, true] },
      { name: 'exactly ttl later', call: 'repeats', args: [[['a', 0], ['a', 60]], 60], expected: [false, false] },
      { name: 'a repeat does not restart the clock', call: 'repeats', args: [[['a', 0], ['a', 50], ['a', 100]], 60], expected: [false, true, false] },
      { name: 'a number and a string are two keys', call: 'repeats', args: [[[1, 0], ['1', 1]], 60], expected: [false, false] },
      { name: '200,000 requests, in time', call: 'repeats', args: [Array.from({ length: 200_000 }, (_, i) => [`k${i % 100_000}`, i]), 1_000_000], expected: Array.from({ length: 200_000 }, (_, i) => i >= 100_000) },
    ],
  },

  uses: 'The same index joins two lists, drops repeated events, counts things by kind and remembers what a slow call returned.',
};
