export default [
  {
    id: 'finds',
    name: "Says yes and no correctly",
    async run(t) {
      const { hasRepeat } = window.answer;
      t.equal([hasRepeat([1, 2, 3, 1]), hasRepeat([1, 2, 3]), hasRepeat([]), hasRepeat([NaN, NaN])], [true, false, false, true], 'the answers');
    },
  },
  {
    id: 'large',
    name: "Handles a long list",
    async run(t) {
      const { hasRepeat } = window.answer;
      t.equal(hasRepeat(Array.from({ length: 200000 }, (_, i) => i)), false, 'the answer');
    },
  },
];
