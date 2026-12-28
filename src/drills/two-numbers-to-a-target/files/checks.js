export default [
  {
    id: 'finds',
    name: "Finds the pair",
    async run(t) {
      const { pair } = window.answer;
      t.equal(pair([2, 7, 11, 15], 9), [0, 1], 'the indexes');
      t.equal(pair([3, 2, 4], 6), [1, 2], 'not the same item twice');
    },
  },
  {
    id: 'same',
    name: "Works with equal values and zero",
    async run(t) {
      const { pair } = window.answer;
      t.equal(pair([3, 3], 6), [0, 1], 'two threes');
      t.equal(pair([0, 4, 0], 0), [0, 2], 'two zeros');
    },
  },
  {
    id: 'none',
    name: "Returns null when there is none",
    async run(t) {
      const { pair } = window.answer;
      t.equal([pair([1], 2), pair([], 0)], [null, null], 'the answers');
    },
  },
];
