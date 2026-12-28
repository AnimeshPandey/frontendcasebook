export default [
  {
    id: 'chain',
    name: "Adds any number of calls",
    async run(t) {
      const { sum } = window.answer;
      t.equal([sum(1)(2)(3)(), sum(5)()], [6, 5], 'the totals');
    },
  },
  {
    id: 'zero',
    name: "Zero and negatives do not end the chain",
    async run(t) {
      const { sum } = window.answer;
      t.equal(sum(1)(0)(-4)(), -3, 'the total');
    },
  },
  {
    id: 'branch',
    name: "An earlier step stays usable",
    async run(t) {
      const { sum } = window.answer;
      const two = sum(2);
      t.equal([two(3)(), two(10)()], [5, 12], 'both branches');
    },
  },
];
