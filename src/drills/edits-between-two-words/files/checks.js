export default [
  {
    id: 'counts',
    name: "Counts both kinds",
    async run(t) {
      const { edits } = window.answer;
      const both = (a, b) => { const r = edits(a, b); return [r.deletions, r.insertions]; };
      t.equal(both('heap', 'pea'), [2, 1], 'heap to pea');
      t.equal(both('same', 'same'), [0, 0], 'no change');
    },
  },
  {
    id: 'empty',
    name: "Handles an empty word",
    async run(t) {
      const { edits } = window.answer;
      const both = (a, b) => { const r = edits(a, b); return [r.deletions, r.insertions]; };
      t.equal(both('', 'abc'), [0, 3], 'from empty');
      t.equal(both('', '\u{1F600}'), [0, 1], 'one emoji');
      t.equal(both('ab', ''), [2, 0], 'to empty');
    },
  },
];
