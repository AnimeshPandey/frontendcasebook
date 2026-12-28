export default [
  {
    id: 'repeats',
    name: "Runs again and again until stopped",
    async run(t) {
      const { every } = window.answer;
      let runs = 0;
      const stop = every(() => runs++, 100);
      await t.tick(350);
      stop();
      await t.tick(500);
      t.equal(runs, 3, 'runs');
    },
  },
  {
    id: 'inside',
    name: "Can be stopped from inside the callback",
    async run(t) {
      const { every } = window.answer;
      let runs = 0;
      const stop = every(() => { if (++runs === 2) stop(); }, 50);
      await t.tick(500);
      t.equal(runs, 2, 'runs');
    },
  },
];
