export default [
  {
    id: 'order',
    name: "Keeps input order whoever finishes first",
    async run(t) {
      const { all } = window.answer;
      let release;
      const slow = new Promise((done) => { release = done; });
      const result = all([slow, Promise.resolve('fast'), 3]);
      release('slow');
      t.equal(await result, ['slow', 'fast', 3], 'the results');
    },
  },
  {
    id: 'reject',
    name: "Rejects with the first failure",
    async run(t) {
      const { all } = window.answer;
      const bad = Promise.reject(new Error('no'));
      bad.catch(() => {});
      const reason = await all([new Promise(() => {}), bad]).then(() => 'resolved', (e) => e.message);
      t.equal(reason, 'no', 'the reason');
    },
  },
  {
    id: 'empty',
    name: "Resolves an empty list, and accepts any iterable",
    async run(t) {
      const { all } = window.answer;
      t.equal(await all([]), [], 'no items');
      t.equal(await all(new Set([1, 2])), [1, 2], 'a set');
    },
  },
];
