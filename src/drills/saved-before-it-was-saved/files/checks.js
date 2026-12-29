export default [
  {
    id: 'waits',
    name: "Resolves after every save, in order",
    async run(t) {
      const save = (n) => new Promise((done) => setTimeout(() => done(n * 10), (4 - n) * 100));
      let out = 'not yet';
      window.answer.saveAll([1, 2, 3], save).then((results) => { out = results; });
      await t.tick(150);
      t.equal(out, 'not yet', 'the result while saves are running');
      await t.tick(1000);
      t.equal(out, [10, 20, 30], 'the results');
    },
  },
  {
    id: 'fails',
    name: "Rejects when a save fails",
    async run(t) {
      const save = (n) => new Promise((done, fail) => setTimeout(() => (n === 2 ? fail(new Error('no')) : done(n)), 100));
      let out = 'not yet';
      window.answer.saveAll([1, 2, 3], save).then(() => { out = 'resolved'; }, () => { out = 'rejected'; });
      await t.tick(300);
      t.equal(out, 'rejected', 'the outcome');
    },
  },
];
