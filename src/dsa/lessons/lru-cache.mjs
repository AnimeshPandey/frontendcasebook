// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// Keys are text, like message ids. The cache has room for all but 2,000 of them. The sizes are set by Firefox,
// where asking for the first key afresh costs about ten times what it does in Chromium.
const id = (i) => `m${i}`;
const sets = Array.from({ length: 62_000 }, (_, i) => ['set', id(i), i]);
// Keys from all over the cache, so that the one read is rarely near either end of it.
const readValues = Array.from({ length: 30_000 }, (_, i) => 2_000 + ((i * 7919) % 60_000));
const reads = readValues.map((value) => ['get', id(value)]);

export default {
  slug: 'lru-cache',
  fn: 'cacheReads',
  title: 'LRU cache: forget what was used longest ago',
  summary: 'Keep a cache to a fixed size by dropping the entry nobody has touched for the longest time.',

  workBug: {
    story: 'A mail app keeps recently opened messages in memory, and drops the one opened longest ago when the cache is full. It remembered the order in an array and moved a key to the end on every use. With a few hundred messages it was fine. With a large offline mailbox, scrolling stuttered.',
    code: [
      'function cacheReads(capacity, actions) {',
      '  const values = new Map();',
      '  const order = [];',
      '  const read = [];',
      '  for (const [kind, key, value] of actions) {',
      "    if (kind === 'get' && !values.has(key)) {",
      '      read.push(null);',
      '      continue;',
      '    }',
      '    if (order.includes(key)) order.splice(order.indexOf(key), 1);',
      '    order.push(key);',
      "    if (kind === 'set') values.set(key, value);",
      '    else read.push(values.get(key));',
      '    if (order.length > capacity) values.delete(order.shift());',
      '  }',
      '  return read;',
      '}',
    ].join('\n'),
    why: 'Every use searches the whole order list for the key and closes the gap it leaves, so each action costs as much as the cache is large.',
  },

  predict: {
    question: 'This version uses the order a Map already keeps. The cache holds 2. It sets 1, sets 2, sets 1 again with a new value, sets 3 and then reads 1. What does it return?',
    code: [
      'function cacheReads(capacity, actions) {',
      '  const cache = new Map();',
      '  const read = [];',
      '  for (const [kind, key, value] of actions) {',
      "    if (kind === 'set') {",
      '      cache.set(key, value);',
      '      if (cache.size > capacity) cache.delete(cache.keys().next().value);',
      '    } else read.push(cache.get(key) ?? null);',
      '  }',
      '  return read;',
      '}',
    ].join('\n'),
    args: [2, [['set', 1, 10], ['set', 2, 20], ['set', 1, 11], ['set', 3, 30], ['get', 1]]],
    options: ['[11]', '[null]', '[10]'],
    answer: '[null]',
    hint: 'Does setting a key that is already in a Map move it to the end?',
    because: 'Setting an existing key changes its value and leaves it where it was. So 1 was still the oldest and was dropped. Delete the key first, then set it, and it moves to the end.',
  },

  // Each row: the action, then the oldest and the newest key after it.
  trace: {
    legend: 'The cache holds 3. The next action is: {}',
    columns: ['Next action', 'Oldest key', 'Newest key'],
    asks: ['Oldest key, the next to go', 'Newest key'],
    words: ['the oldest key', 'the newest key'],
    done: 'That is the whole trace. Reading a key saved it, and the one left alone was dropped.',
    rows: [['set 1', 1, 1], ['set 2', 1, 2], ['set 3', 1, 3], ['get 1', 2, 1], ['set 4', 3, 4], ['set 3', 1, 3]],
    run: () => {
      const cache = new Map();
      return [['set', 1], ['set', 2], ['set', 3], ['get', 1], ['set', 4], ['set', 3]].map(([kind, key]) => {
        cache.delete(key);
        cache.set(key, true);
        if (cache.size > 3) cache.delete(cache.keys().next().value);
        const keys = [...cache.keys()];
        return [`${kind} ${key}`, keys[0], keys[keys.length - 1]];
      });
    },
  },

  example: {
    steps: [
      { goal: 'A Map remembers the order keys were added in', code: 'function cacheReads(capacity, actions) {\n  const cache = new Map();' },
      { goal: 'Using a key moves it to the end: delete it, then set it', code: '  const use = (key, value) => {\n    cache.delete(key);\n    cache.set(key, value);' },
      { goal: 'When it is too full, the first key is the one used longest ago', code: '    if (cache.size > capacity) cache.delete(cache.keys().next().value);\n  };' },
      { goal: 'Writing uses the key, and so does a read that finds it', code: "  const read = [];\n  for (const [kind, key, value] of actions) {\n    if (kind === 'set') use(key, value);\n    else if (cache.has(key)) {\n      read.push(cache.get(key));\n      use(key, cache.get(key));\n    } else read.push(null);\n  }\n  return read;\n}" },
    ],
    cost: 'Finding a key stays quick as the cache grows. Asking for the first key afresh does not, which matters in a large cache.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    if (cache.size >= capacity) cache.delete(cache.keys().next().value);', instead: '    if (cache.size > capacity) cache.delete(cache.keys().next().value);' },
      { wrong: '      use(key, value);', instead: '      use(key, cache.get(key));' },
    ],
  },

  write: {
    starter: "function cacheReads(capacity, actions) {\n  // Each action is ['set', key, value] or ['get', key]. Return what each get finds, or null.\n  // The cache holds at most `capacity` keys, and drops the one used longest ago.\n  return [];\n}\n",
    tests: [
      { name: 'a read saves a key', call: 'cacheReads', args: [2, [['set', 1, 10], ['set', 2, 20], ['get', 1], ['set', 3, 30], ['get', 1], ['get', 2]]], expected: [10, 10, null] },
      { name: 'writing again saves a key', call: 'cacheReads', args: [2, [['set', 1, 10], ['set', 2, 20], ['set', 1, 11], ['set', 3, 30], ['get', 1], ['get', 2]]], expected: [11, null] },
      { name: 'a missing key', call: 'cacheReads', args: [1, [['get', 1]]], expected: [null] },
      { name: 'room for one', call: 'cacheReads', args: [1, [['set', 1, 10], ['set', 2, 20], ['get', 1], ['get', 2]]], expected: [null, 20] },
      { name: 'a value of zero is a value', call: 'cacheReads', args: [2, [['set', 1, 0], ['get', 1], ['get', 1]]], expected: [0, 0] },
      { name: '62,000 sets and 30,000 reads, in time', call: 'cacheReads', args: [60_000, [...sets, ...reads]], expected: readValues },
    ],
  },

  twist: {
    fn: 'fresh',
    prompt: 'Write fresh(ttl, actions). Each action has a time first: [time, "set", key, value] or [time, "get", key], in order of time. A value lasts ttl after it was set. Return what each get finds, or null.',
    starter: 'function fresh(ttl, actions) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function fresh(ttl, actions) {',
      '  const cache = new Map();',
      '  const read = [];',
      '  for (const [time, kind, key, value] of actions) {',
      "    if (kind === 'set') cache.set(key, { value, until: time + ttl });",
      '    else {',
      '      const entry = cache.get(key);',
      '      read.push(entry && time < entry.until ? entry.value : null);',
      '    }',
      '  }',
      '  return read;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'still fresh', call: 'fresh', args: [10, [[0, 'set', 'a', 1], [9, 'get', 'a']]], expected: [1] },
      { name: 'just expired', call: 'fresh', args: [10, [[0, 'set', 'a', 1], [10, 'get', 'a']]], expected: [null] },
      { name: 'setting again starts over', call: 'fresh', args: [10, [[0, 'set', 'a', 1], [8, 'set', 'a', 2], [15, 'get', 'a']]], expected: [2] },
      { name: 'reading does not extend it', call: 'fresh', args: [10, [[0, 'set', 'a', 1], [9, 'get', 'a'], [11, 'get', 'a']]], expected: [1, null] },
      { name: 'never set', call: 'fresh', args: [10, [[0, 'get', 'a']]], expected: [null] },
    ],
  },

  uses: 'The same idea bounds an image cache, a memoised selector and the list of recently viewed items.',
};
