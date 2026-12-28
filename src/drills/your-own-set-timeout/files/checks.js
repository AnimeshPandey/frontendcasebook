export default [
  {
    id: 'runs',
    name: "Runs once, after the delay, with the arguments",
    async run(t) {
      const { later } = window.answer;
      const seen = [];
      later((a, b) => seen.push(a + b), 100, 1, 2);
      await t.tick(60);
      t.equal(seen, [], 'before the delay');
      await t.tick(200);
      t.equal(seen, [3], 'after the delay');
    },
  },
  {
    id: 'cancel',
    name: "A cancelled timer never runs",
    async run(t) {
      const { later, cancel } = window.answer;
      let runs = 0;
      const id = later(() => runs++, 50);
      cancel(id);
      cancel(id);
      await t.tick(200);
      t.equal(runs, 0, 'runs');
    },
  },
  {
    id: 'two',
    name: "Keeps two timers apart",
    async run(t) {
      const { later, cancel } = window.answer;
      const seen = [];
      const first = later(() => seen.push('first'), 40);
      later(() => seen.push('second'), 40);
      cancel(first);
      await t.tick(200);
      t.equal(seen, ['second'], 'what ran');
    },
  },
];
