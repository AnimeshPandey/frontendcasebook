export default [
  {
    id: 'mixed',
    name: "Finds the best stretch",
    async run(t) {
      const { bestRun } = window.answer;
      const run = bestRun([-2, 1, -3, 4, -1, 2, 1, -5, 4]);
      t.equal([run.sum, run.from, run.to], [6, 3, 6], 'sum, from and to');
    },
  },
  {
    id: 'negative',
    name: "Picks the least bad when all are negative",
    async run(t) {
      const { bestRun } = window.answer;
      const run = bestRun([-5, -2, -9]);
      t.equal([run.sum, run.from, run.to], [-2, 1, 1], 'sum, from and to');
    },
  },
  {
    id: 'empty',
    name: "Returns null for no days",
    async run(t) {
      const { bestRun } = window.answer;
      t.equal(bestRun([]), null, 'the answer');
    },
  },
];
