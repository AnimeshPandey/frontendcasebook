// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// A place on the ring for any text, from 0 to 2^32 - 1.
const hashSource = [
  '  const hash = (text) => {',
  '    let h = 2166136261;',
  '    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);',
  '    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);',
  '    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);',
  '    return (h ^ (h >>> 16)) >>> 0;',
  '  };',
].join('\n');

const solution = [
  { goal: 'A place on the ring for any text, a server or a key', code: `function ownersOf(servers, keys, copies) {\n${hashSource}` },
  { goal: 'Each server stands at several places, and the ring is sorted once', code: '  const ring = [];\n  for (const server of servers) {\n    for (let i = 0; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);\n  }\n  ring.sort((a, b) => a[0] - b[0]);' },
  { goal: 'Halve the ring to find the first place at or after the key', code: '  return keys.map((key) => {\n    const at = hash(key);\n    let low = 0;\n    let high = ring.length;\n    while (low < high) {\n      const mid = (low + high) >> 1;\n      if (ring[mid][0] < at) low = mid + 1;\n      else high = mid;\n    }' },
  { goal: 'A key past the last place belongs to the first', code: '    return ring[low % ring.length][1];\n  });\n}' },
];
const ownersOf = new Function(`${solution.map((step) => step.code).join('\n')}\nreturn ownersOf;`)();

const three = ['ash', 'birch', 'cedar'];
const four = [...three, 'dogwood'];
const keys = ['cart:1', 'cart:2', 'cart:3', 'user:1', 'user:2', 'user:3', 'page:1', 'page:2', 'page:3', 'page:4'];
const manyServers = Array.from({ length: 100 }, (_, i) => `server-${i}`);
const manyKeys = Array.from({ length: 50_000 }, (_, i) => `key:${i}`);
const expected = (servers, asked, copies) => ownersOf(servers, asked, copies);
const test = (name, servers, asked, copies) => ({ name, call: 'ownersOf', args: [servers, asked, copies], expected: expected(servers, asked, copies) });

export default {
  slug: 'consistent-hashing',
  fn: 'ownersOf',
  title: 'Consistent hashing: the ring',
  summary: 'Give each key a server so that adding a server moves only the keys it takes.',

  workBug: {
    story: 'A cache client picked the server for a key by walking a ring of server places. It worked the places out again for every key, so with 100 servers at 100 places each, one lookup did 10,000 hashes.',
    code: [
      'function ownersOf(servers, keys, copies) {',
      hashSource,
      '  return keys.map((key) => {',
      '    const at = hash(key);',
      '    let first = null;',
      '    let next = null;',
      '    for (const server of servers) {',
      '      for (let i = 0; i < copies; i++) {',
      '        const point = hash(`${server}#${i}`);',
      '        if (!first || point < first[0]) first = [point, server];',
      '        if (point >= at && (!next || point < next[0])) next = [point, server];',
      '      }',
      '    }',
      '    return (next ?? first)[1];',
      '  });',
      '}',
    ].join('\n'),
    why: 'The ring is rebuilt and walked from one end to the other for every single key.',
  },

  predict: {
    question: 'Three servers stand at one place each, in the order cedar, ash, birch round the ring. cart:1 falls before the first place and cart:2 past the last. This version does not go round: past the last place it takes the last server. What does it return for cart:1 and cart:2?',
    code: [
      'function ownersOf(servers, keys, copies) {',
      hashSource,
      '  const ring = [];',
      '  for (const server of servers) {',
      '    for (let i = 0; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);',
      '  }',
      '  ring.sort((a, b) => a[0] - b[0]);',
      '  return keys.map((key) => {',
      '    const found = ring.find(([place]) => place >= hash(key));',
      '    return (found ?? ring[ring.length - 1])[1];',
      '  });',
      '}',
    ].join('\n'),
    args: [three, ['cart:1', 'cart:2'], 1],
    options: ['["cedar","cedar"]', '["cedar","birch"]', '["ash","birch"]'],
    answer: '["cedar","birch"]',
    hint: 'Which place does each key meet first going forward, and what does this code do when there is none?',
    because: 'cart:1 meets cedar first. cart:2 is past birch, the last place, and on a ring the next place after that is the first one, cedar. This version stops at birch, so the server that should own those keys never sees them.',
  },

  // Each row: the place of the key, then the index of its point and where that point stands.
  trace: {
    legend: 'Points 0, 1 and 2 stand at 10, 45 and 80. The next key is at {}',
    columns: ['Key at', 'Index of its point', 'Place of that point'],
    asks: ['Index of its point', 'Place of that point'],
    words: ['the index', 'the place'],
    done: 'That is the whole trace. A key at a point belongs to it, and a key past the last point goes round to the first.',
    rows: [[5, 0, 10], [50, 2, 80], [90, 0, 10], [45, 1, 45], [81, 0, 10]],
    run: () => [5, 50, 90, 45, 81].map((key) => {
      const points = [10, 45, 80];
      let low = 0;
      let high = points.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (points[mid] < key) low = mid + 1;
        else high = mid;
      }
      return [key, low % points.length, points[low % points.length]];
    }),
  },

  example: {
    steps: solution,
    cost: 'Building the ring hashes each place once and sorts them. After that each key costs one hash and about log of the number of places.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    return ring[Math.min(low, ring.length - 1)][1];', instead: '    return ring[low % ring.length][1];' },
      { wrong: '    for (let i = 1; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);', instead: '    for (let i = 0; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);' },
    ],
  },

  write: {
    starter: `function ownersOf(servers, keys, copies) {\n${hashSource}\n  // Server s stands at hash(\`\${s}#0\`) up to copies - 1, and there is at least one server.\n  // Return the owner of each key.\n  return [];\n}\n`,
    tests: [
      test('three servers, one place each', three, ['cart:1', 'cart:2', 'user:2', 'page:1'], 1),
      test('keys past the last place go round', three, ['cart:2', 'user:3', 'page:1'], 1),
      test('one server takes every key', ['solo'], keys, 3),
      test('fifty places each', three, keys, 50),
      test('a fourth server joins', four, keys, 50),
      test('the same key twice, the same owner', three, ['cart:1', 'user:1', 'cart:1'], 50),
      test('50,000 keys on 10,000 places, in time', manyServers, manyKeys, 100),
    ],
  },

  twist: {
    fn: 'replicasOf',
    prompt: 'A key is now stored on several servers: the next different ones round the ring. Write replicasOf(servers, key, copies, count), which returns up to count servers, the owner first. copies is still the number of places for each server, and count is how many servers to return.',
    starter: `function replicasOf(servers, key, copies, count) {\n${hashSource}\n  return [];\n}\n`,
    driver: '',
    solution: [
      'function replicasOf(servers, key, copies, count) {',
      hashSource,
      '  const ring = [];',
      '  for (const server of servers) {',
      '    for (let i = 0; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);',
      '  }',
      '  ring.sort((a, b) => a[0] - b[0]);',
      '  const start = Math.max(0, ring.findIndex(([place]) => place >= hash(key)));',
      '  const found = new Set();',
      '  for (let step = 0; step < ring.length && found.size < count; step++) {',
      '    found.add(ring[(start + step) % ring.length][1]);',
      '  }',
      '  return [...found];',
      '}',
    ].join('\n'),
    tests: [
      { name: 'two of three', call: 'replicasOf', args: [three, 'cart:1', 1, 2], expected: ['cedar', 'ash'] },
      { name: 'round the end of the ring', call: 'replicasOf', args: [three, 'cart:2', 1, 3], expected: ['cedar', 'ash', 'birch'] },
      { name: 'more than there are', call: 'replicasOf', args: [three, 'cart:1', 50, 9], expected: ['cedar', 'ash', 'birch'] },
      { name: 'no server twice', call: 'replicasOf', args: [['solo'], 'cart:1', 20, 3], expected: ['solo'] },
    ],
  },

  uses: 'The same ring lets a cache grow by one server and move only the keys that server takes, and lets a database put copies of a row on the next servers round.',
};
