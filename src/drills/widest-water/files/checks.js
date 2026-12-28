export default [
  {
    id: 'typical',
    name: "Finds the largest area",
    async run(t) {
      const { mostWater } = window.answer;
      t.equal(mostWater([1, 8, 6, 2, 5, 4, 8, 3, 7]), 49, 'the area');
    },
  },
  {
    id: 'small',
    name: "Handles short and flat inputs",
    async run(t) {
      const { mostWater } = window.answer;
      t.equal([mostWater([]), mostWater([5]), mostWater([1, 1]), mostWater([0, 0, 0])], [0, 0, 1, 0], 'the areas');
    },
  },
  {
    id: 'long',
    name: "Handles a long list",
    async run(t) {
      const { mostWater } = window.answer;
      t.equal(mostWater(Array.from({ length: 100000 }, () => 2)), 199998, 'the area');
    },
  },
];
