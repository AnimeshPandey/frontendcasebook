// See heaps.mjs for what this file is.
const top = 'Array.from({ length: b.length + 1 }, (_, j) => j)';
const same = '(a[i - 1] === b[j - 1] ? 0 : 1)';

export default {
  mistakes: [
    { edits: [['const row = [i];', 'const row = [0];']], args: ['abcd', 'bcd'] },
    { edits: [[top, 'Array.from({ length: b.length + 1 }, () => 0)']], args: ['', 'abc'] },
    { edits: [[same, '1']], args: ['node', 'node'] },
    { edits: [['    above = row;\n', '']], args: ['kitten', 'sitting'] },
  ],
  variants: [
    { edits: [[same, '(a[i - 1] === b[j - 1] ? 0 : 2)']], args: ['kitten', 'sitting'] },
    { edits: [[top, 'Array.from({ length: b.length + 1 }, () => 0)'], ['return above[b.length];', 'return above.reduce((least, cell) => Math.min(least, cell));']], args: ['node', 'the nod of'] },
    { edits: [['return above[b.length];', 'return above[b.length] <= 2 ? above[b.length] : null;']], args: ['kitten', 'sitting'] },
  ],
  // Two random words of the same length. Each count is one choice between options, a call to Math.min.
  cost: {
    sizes: [6, 8, 10],
    args: (n, value, random) => [0, 1].map(() => Array.from({ length: n }, () => 'abcdefghij'[Math.floor(random() * 10)]).join('')),
    around: (run, tick) => {
      const { min } = Math;
      Math.min = (...args) => { tick(); return min(...args); };
      try { run(); } finally { Math.min = min; }
    },
  },
};
