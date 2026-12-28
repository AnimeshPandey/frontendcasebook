export default [
  {
    id: 'distinct',
    name: "Lists each pair once, sorted",
    async run(t) {
      const { pairs } = window.answer;
      t.equal(pairs([5, 1, 4, 2, 3, 1, 5, 4], 6), [[1, 5], [2, 4]], 'pairs');
    },
  },
  {
    id: 'self',
    name: "Pairs a value with itself only if it appears twice",
    async run(t) {
      const { pairs } = window.answer;
      t.equal(pairs([3, 3, 3], 6), [[3, 3]], 'twice or more');
      t.equal(pairs([3, 1], 6), [], 'once');
      t.equal(pairs([-1, 1, 0, 0], 0), [[-1, 1], [0, 0]], 'around zero');
    },
  },
];
