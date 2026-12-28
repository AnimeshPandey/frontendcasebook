export default [
  {
    id: 'plain',
    name: "Gets the products",
    async run(t) {
      const { others } = window.answer;
      t.equal(others([1, 2, 3, 4]), [24, 12, 8, 6], 'the result');
    },
  },
  {
    id: 'zeros',
    name: "Handles one and two zeros",
    async run(t) {
      const { others } = window.answer;
      t.equal(others([2, 0, 5]), [0, 10, 0], 'one zero');
      t.equal(others([0, 0, 5]), [0, 0, 0], 'two zeros');
    },
  },
  {
    id: 'small',
    name: "Handles short lists",
    async run(t) {
      const { others } = window.answer;
      t.equal(others([7]), [1], 'one number');
      t.equal(others([]), [], 'none');
    },
  },
];
