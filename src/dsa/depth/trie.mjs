// See heaps.mjs for what this file is.
const step = 'node = node.next.get(letter);\n      node.count += 1;\n    }';
const atEnd = 'node = node.next.get(letter);\n    }\n    node.count += 1;';
const walk = 'for (const letter of prefix)';

export default {
  mistakes: [
    { edits: [['    node.count += 1;\n    for', '    for']], args: [['a', 'b'], ['']] },
    { edits: [['if (!node.next.has(letter)) node.next.set', 'node.next.set']], args: [['car', 'cart'], ['ca']] },
    { edits: [[step, atEnd]], args: [['car', 'cart'], ['ca']] },
    { edits: [[walk, 'for (const letter of prefix.slice(0, -1))']], args: [['cat'], ['car']] },
  ],
  variants: [
    { edits: [['    node.count += 1;\n    for', '    for'], [step, atEnd]], args: [['a', 'a', 'ab'], ['a']] },
    { edits: [['for (const letter of word)', 'for (const letter of [...word].reverse())'], [walk, 'for (const letter of [...prefix].reverse())']], args: [['running', 'sing', 'run'], ['ing']] },
    { edits: [['for (const letter of word)', 'for (const letter of word.toLowerCase())'], [walk, 'for (const letter of prefix.toLowerCase())']], args: [['Car', 'cart'], ['CA']] },
  ],
  // As many searches as words, each for the first four letters of one. The trie is counted by its map lookups
  // and writes, and the filter by the words it tests.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n) => {
      const words = Array.from({ length: n }, (_, i) => `w${String(i).padStart(6, '0')}`);
      return [words, words.map((word) => word.slice(0, 4))];
    },
    around: (run, tick) => {
      const map = { get: Map.prototype.get, set: Map.prototype.set, has: Map.prototype.has };
      const { startsWith } = String.prototype;
      for (const [name, real] of Object.entries(map)) Map.prototype[name] = function (...args) { tick(); return real.apply(this, args); };
      String.prototype.startsWith = function (...args) { tick(); return startsWith.apply(this, args); };
      try { run(); } finally { Object.assign(Map.prototype, map); String.prototype.startsWith = startsWith; }
    },
  },
};
