export default [
  {
    id: 'order',
    name: "Runs one at a time",
    async run(t) {
      const { series } = window.answer;
      const log = [];
      const job = (id, ms) => () => new Promise((done) => { log.push(`start ${id}`); setTimeout(() => { log.push(`end ${id}`); done(id); }, ms); });
      const all = series([job(1, 50), job(2, 10)]);
      await t.tick(0);
      await t.tick(100);
      t.equal(await all, [1, 2], 'results');
      t.equal(log, ['start 1', 'end 1', 'start 2', 'end 2'], 'order');
    },
  },
  {
    id: 'stops',
    name: "Stops at the first failure",
    async run(t) {
      const { series } = window.answer;
      let later = 0;
      const reason = await series([() => 1, () => Promise.reject(new Error('no')), () => later++]).then(() => 'resolved', (e) => e.message);
      t.equal([reason, later], ['no', 0], 'reason and later jobs');
    },
  },
];
