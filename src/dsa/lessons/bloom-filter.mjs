// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// The places a text gets in a filter of `size` bits, one for each seed.
const positionsSource = [
  '  const positions = (text) => Array.from({ length: hashes }, (_, seed) => {',
  '    let h = 2166136261 ^ seed;',
  '    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);',
  '    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);',
  '    return ((h ^ (h >>> 13)) >>> 0) % size;',
  '  });',
].join('\n');
const places = new Function('text', 'size', 'hashes', `${positionsSource}\n  return positions(text);`);

const four = ['/', '/about', '/blog', '/cart'];
const others = ['/docs', '/faq', '/help', '/jobs', '/login', '/news', '/pricing', '/search', '/shop', '/team', '/terms', '/contact'];
const many = Array.from({ length: 100_000 }, (_, i) => `/p/${i}`);

export default {
  slug: 'bloom-filter',
  fn: 'mightHaveSeen',
  title: 'Bloom filters: a cheap "no"',
  summary: 'Ask whether something was seen before without keeping the things themselves.',

  workBug: {
    story: 'A crawler kept every address it had fetched in a list, and checked each new link against it. The list was checked with includes, so the more it had fetched, the slower every link became.',
    code: [
      'function mightHaveSeen(added, asked) {',
      '  const list = [];',
      '  for (const url of added) if (!list.includes(url)) list.push(url);',
      '  return asked.map((url) => list.includes(url));',
      '}',
    ].join('\n'),
    why: 'Each check walks the whole list, and the list holds every address in full.',
  },

  predict: {
    question: 'This version says yes when any of the places is set. Four pages were added. It is asked about /blog, which was added, and /help, which was not but shares one of its three places with them. What does it return?',
    code: [
      'function mightHaveSeen(added, asked, size, hashes) {',
      '  const bits = new Uint8Array(size);',
      positionsSource,
      '  for (const url of added) {',
      '    for (const at of positions(url)) bits[at] = 1;',
      '  }',
      '  return asked.map((url) => positions(url).some((at) => bits[at] === 1));',
      '}',
    ].join('\n'),
    args: [four, ['/blog', '/help'], 64, 3],
    options: ['[true,false]', '[true,true]', '[false,false]'],
    answer: '[true,true]',
    hint: 'For each page asked about, is at least one of its places set? That is all this code asks.',
    because: '/help has at least one place in common with the pages that were added, and one is enough for this code. A page was added only if all of its places are set, so the check must use every.',
  },

  // Each row: the places the page gets, how many were already set, how many are set afterwards.
  trace: {
    legend: 'The next page gets places {} in a filter of 16 bits',
    columns: ['Places', 'Already set', 'Set in all'],
    asks: ['Already set', 'Set in all'],
    words: ['the number already set', 'the number set in all'],
    done: 'That is the whole trace. Five pages set 8 of the 16 bits, because some places were shared.',
    rows: [['8 and 1', 0, 2], ['9 and 1', 1, 3], ['3 and 7', 0, 5], ['14 and 10', 0, 7], ['13 and 3', 1, 8]],
    run: () => {
      const bits = new Set();
      return ['/', '/about', '/blog', '/cart', '/docs'].map((url) => {
        const at = places(url, 16, 2);
        const before = at.filter((p) => bits.has(p)).length;
        for (const p of at) bits.add(p);
        return [at.join(' and '), before, bits.size];
      });
    },
  },

  example: {
    steps: [
      { goal: 'The filter is a row of bits, all clear', code: 'function mightHaveSeen(added, asked, size, hashes) {\n  const bits = new Uint8Array(size);' },
      { goal: 'Each seed gives a text one place, and the mixing spreads close texts apart', code: positionsSource },
      { goal: 'Adding a page sets its places and keeps nothing else', code: '  for (const url of added) {\n    for (const at of positions(url)) bits[at] = 1;\n  }' },
      { goal: 'A page may have been added only when all of its places are set', code: '  return asked.map((url) => positions(url).every((at) => bits[at] === 1));\n}' },
    ],
    cost: 'Each add or check costs one hash for each seed, whatever has been added before, and the memory is the bits you chose at the start.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  return asked.map((url) => positions(url).some((at) => bits[at] === 1));', instead: '  return asked.map((url) => positions(url).every((at) => bits[at] === 1));' },
      { wrong: '    let h = 2166136261;', instead: '    let h = 2166136261 ^ seed;' },
    ],
  },

  write: {
    starter: `function mightHaveSeen(added, asked, size, hashes) {\n${positionsSource}\n  // Set the places of each added page. Then answer true or false for each page asked about.\n  return [];\n}\n`,
    tests: [
      { name: 'pages that were added', call: 'mightHaveSeen', args: [['/a', '/b'], ['/a', '/b'], 1000, 3], expected: [true, true] },
      { name: 'pages that were not', call: 'mightHaveSeen', args: [['/a', '/b'], ['/c', '/d'], 1000, 3], expected: [false, false] },
      { name: 'twelve others in 64 bits', call: 'mightHaveSeen', args: [four, others, 64, 3], expected: others.map(() => false) },
      { name: 'two more others', call: 'mightHaveSeen', args: [['/item/1', '/item/2', '/item/3', '/item/4'], ['/item/5', '/item/35'], 64, 3], expected: [false, false] },
      { name: 'nothing added', call: 'mightHaveSeen', args: [[], ['/x'], 64, 3], expected: [false] },
      { name: 'a full filter says yes to a page never added', call: 'mightHaveSeen', args: [four, ['/docs'], 8, 3], expected: [true] },
      { name: '100,000 pages, in time', call: 'mightHaveSeen', args: [many, many, 1_000_000, 3], expected: many.map(() => true) },
    ],
  },

  twist: {
    fn: 'runFilter',
    prompt: 'Pages can now be removed. Write runFilter(events, size, hashes). Each event is add, remove or has with a page, and you return the answer to each has in order. Each remove undoes one earlier add of that page.',
    starter: `function runFilter(events, size, hashes) {\n${positionsSource}\n  return [];\n}\n`,
    driver: '',
    solution: [
      'function runFilter(events, size, hashes) {',
      '  const counts = new Uint32Array(size);',
      positionsSource,
      '  const answers = [];',
      '  for (const [kind, url] of events) {',
      '    const at = positions(url);',
      '    if (kind === \'add\') for (const p of at) counts[p] += 1;',
      '    else if (kind === \'remove\') for (const p of at) counts[p] -= 1;',
      '    else answers.push(at.every((p) => counts[p] > 0));',
      '  }',
      '  return answers;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'added, then removed', call: 'runFilter', args: [[['add', '/a'], ['has', '/a'], ['remove', '/a'], ['has', '/a']], 1000, 3], expected: [true, false] },
      { name: 'the other page stays', call: 'runFilter', args: [[['add', '/'], ['add', '/about'], ['remove', '/'], ['has', '/about']], 8, 3], expected: [true] },
      { name: 'added twice, removed once', call: 'runFilter', args: [[['add', '/a'], ['add', '/a'], ['remove', '/a'], ['has', '/a']], 64, 3], expected: [true] },
      { name: 'never added', call: 'runFilter', args: [[['has', '/a']], 64, 3], expected: [false] },
    ],
  },

  uses: 'The same test lets a database skip a file that cannot hold a key, so most lookups for a missing key never read the disk.',
};
