export default [
  {
    id: 'wraps',
    name: "Wraps round the end",
    async run(t) {
      const { nextTwo } = window.answer;
      t.equal(nextTwo([1, 2, 3, 4]), [6, 12, 4, 2], 'four');
    },
  },
  {
    id: 'short',
    name: "Handles short lists",
    async run(t) {
      const { nextTwo } = window.answer;
      t.equal([nextTwo([]), nextTwo([3]), nextTwo([2, 5])], [[], [9], [10, 10]], 'the results');
    },
  },
];
