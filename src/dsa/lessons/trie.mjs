// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// Different four letter codes, and many short searches over them.
const codes = (count) => Array.from({ length: count }, (_, i) => i.toString(36).padStart(4, '0'));
const searches = (words, count) => Array.from({ length: count }, (_, i) => words[(i * 7) % words.length].slice(0, 2));
const starting = (words, prefixes) => {
  const seen = new Map();
  for (const word of words) seen.set(word.slice(0, 2), (seen.get(word.slice(0, 2)) ?? 0) + 1);
  return prefixes.map((prefix) => seen.get(prefix) ?? 0);
};
const WORDS = codes(50_000);
const PREFIXES = searches(WORDS, 20_000);

export default {
  slug: 'trie',
  fn: 'countPrefixes',
  title: 'Trie: walk a prefix, do not scan the list',
  summary: 'Store shared beginnings once, and count the words under each one.',

  workBug: {
    story: 'A command palette showed how many commands matched what had been typed. It filtered the whole list on every search. With tens of thousands of generated commands and a replay of saved searches, the report page never finished.',
    code: [
      'function countPrefixes(words, prefixes) {',
      '  return prefixes.map((prefix) => words.filter((word) => word.startsWith(prefix)).length);',
      '}',
    ].join('\n'),
    why: 'Every search reads every word, so the work grows with words times searches.',
  },

  predict: {
    question: 'This version adds one to the count where each word ends. The words are car, cart and dog. What does it return for the searches ca and car?',
    code: [
      'function countPrefixes(words, prefixes) {',
      '  const root = { count: 0, next: new Map() };',
      '  for (const word of words) {',
      '    let node = root;',
      '    for (const letter of word) {',
      '      if (!node.next.has(letter)) node.next.set(letter, { count: 0, next: new Map() });',
      '      node = node.next.get(letter);',
      '    }',
      '    node.count += 1;',
      '  }',
      '  return prefixes.map((prefix) => {',
      '    let node = root;',
      '    for (const letter of prefix) {',
      '      node = node.next.get(letter);',
      '      if (!node) return 0;',
      '    }',
      '    return node.count;',
      '  });',
      '}',
    ].join('\n'),
    args: [['car', 'cart', 'dog'], ['ca', 'car']],
    options: ['[2,2]', '[0,1]', '[0,2]'],
    answer: '[0,1]',
    hint: 'Which nodes had anything added to them?',
    because: 'Only the last letter of each word was counted, so ca shows none and car shows only itself. Count at every node the word passes through.',
  },

  // Each row: the word added, then the nodes there are and the words that start with t.
  trace: {
    legend: 'Add the word {}',
    columns: ['Word added', 'Nodes', 'Words starting with t'],
    asks: ['Nodes now, not counting the root', 'Words that start with t'],
    words: ['the number of nodes', 'the number of words'],
    done: 'That is the whole trace. Five words with eleven letters between them took eight nodes.',
    rows: [['to', 2, 1], ['tea', 4, 2], ['ten', 5, 3], ['in', 7, 3], ['inn', 8, 3]],
    run: () => {
      const root = { count: 0, next: new Map() };
      let nodes = 0;
      return ['to', 'tea', 'ten', 'in', 'inn'].map((word) => {
        let node = root;
        for (const letter of word) {
          if (!node.next.has(letter)) { node.next.set(letter, { count: 0, next: new Map() }); nodes += 1; }
          node = node.next.get(letter);
          node.count += 1;
        }
        return [word, nodes, root.next.get('t').count];
      });
    },
  },

  example: {
    steps: [
      { goal: 'The root is the empty prefix', code: 'function countPrefixes(words, prefixes) {\n  const root = { count: 0, next: new Map() };' },
      { goal: 'Add each word one letter at a time, counting every node it passes', code: '  for (const word of words) {\n    let node = root;\n    node.count += 1;\n    for (const letter of word) {\n      if (!node.next.has(letter)) node.next.set(letter, { count: 0, next: new Map() });\n      node = node.next.get(letter);\n      node.count += 1;\n    }\n  }' },
      { goal: 'A search walks its own letters and reads the count', code: '  return prefixes.map((prefix) => {\n    let node = root;\n    for (const letter of prefix) {\n      node = node.next.get(letter);\n      if (!node) return 0;\n    }\n    return node.count;\n  });\n}' },
    ],
    cost: 'Building takes one step for each letter stored. A search takes one step for each letter typed, however many words there are.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '      node.count = 1;', instead: '      node.count += 1;' },
      { wrong: '    return node.next.size;', instead: '    return node.count;' },
    ],
  },

  write: {
    starter: 'function countPrefixes(words, prefixes) {\n  // The words are all different. For each prefix, return how many words start with it.\n  return [];\n}\n',
    tests: [
      { name: 'some and none', call: 'countPrefixes', args: [['car', 'cart', 'dog'], ['ca', 'car', 'd', 'x']], expected: [2, 2, 1, 0] },
      { name: 'an empty search counts all', call: 'countPrefixes', args: [['a', 'b'], ['']], expected: [2] },
      { name: 'longer than the word', call: 'countPrefixes', args: [['an'], ['an', 'ant']], expected: [1, 0] },
      { name: 'one word inside another', call: 'countPrefixes', args: [['car', 'card', 'care'], ['car', 'card']], expected: [3, 1] },
      { name: 'no words', call: 'countPrefixes', args: [[], ['a']], expected: [0] },
      { name: '50,000 words and 20,000 searches, in time', call: 'countPrefixes', args: [WORDS, PREFIXES], expected: starting(WORDS, PREFIXES) },
    ],
  },

  twist: {
    fn: 'shortestPrefixes',
    prompt: 'Write shortestPrefixes(words): for each word, the shortest beginning that no other word has, or the whole word if there is none.',
    starter: 'function shortestPrefixes(words) {\n  // The words are all different.\n  return [];\n}\n',
    driver: '',
    solution: [
      'function shortestPrefixes(words) {',
      '  const root = { count: 0, next: new Map() };',
      '  for (const word of words) {',
      '    let node = root;',
      '    for (const letter of word) {',
      '      if (!node.next.has(letter)) node.next.set(letter, { count: 0, next: new Map() });',
      '      node = node.next.get(letter);',
      '      node.count += 1;',
      '    }',
      '  }',
      '  return words.map((word) => {',
      '    let node = root;',
      "    let prefix = '';",
      '    for (const letter of word) {',
      '      node = node.next.get(letter);',
      '      prefix += letter;',
      '      if (node.count === 1) break;',
      '    }',
      '    return prefix;',
      '  });',
      '}',
    ].join('\n'),
    tests: [
      { name: 'three commands', call: 'shortestPrefixes', args: [['dog', 'dove', 'cat']], expected: ['dog', 'dov', 'c'] },
      { name: 'one word inside another', call: 'shortestPrefixes', args: [['a', 'ab']], expected: ['a', 'ab'] },
      { name: 'no words', call: 'shortestPrefixes', args: [[]], expected: [] },
      { name: '50,000 codes, in time', call: 'shortestPrefixes', args: [WORDS], expected: WORDS },
    ],
  },

  uses: 'The same tree drives autocomplete, routes addresses by path and finds the shortest command that is not ambiguous.',
};
