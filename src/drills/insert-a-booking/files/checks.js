export default [
  {
    id: 'middle',
    name: "Swallows every range it meets",
    async run(t) {
      const { insert } = window.answer;
      t.equal(insert([[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8]), [[1, 2], [3, 10], [12, 16]], 'the day');
    },
  },
  {
    id: 'edges',
    name: "Handles the ends and an empty day",
    async run(t) {
      const { insert } = window.answer;
      t.equal(insert([[5, 6]], [1, 2]), [[1, 2], [5, 6]], 'before');
      t.equal(insert([[1, 2]], [5, 6]), [[1, 2], [5, 6]], 'after');
      t.equal(insert([], [1, 2]), [[1, 2]], 'empty');
    },
  },
  {
    id: 'input',
    name: "Leaves the input as it was",
    async run(t) {
      const { insert } = window.answer;
      const busy = [[1, 3]];
      const added = [2, 4];
      t.equal(insert(busy, added), [[1, 4]], 'the day');
      t.equal([busy, added], [[[1, 3]], [2, 4]], 'the inputs');
    },
  },
];
