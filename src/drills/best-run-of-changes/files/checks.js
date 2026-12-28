export default [
  {
    id: 'mixed',
    name: "Finds the best stretch",
    async run(t) {
      const { bestRun } = window.answer;
      t.equal(bestRun([-2, 1, -3, 4, -1, 2, 1, -5, 4]), { sum: 6, from: 3, to: 6 }, 'the run');
    },
  },
  {
    id: 'negative',
    name: "Picks the least bad when all are negative",
    async run(t) {
      const { bestRun } = window.answer;
      t.equal(bestRun([-5, -2, -9]), { sum: -2, from: 1, to: 1 }, 'the run');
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
