export default [
  {
    id: 'once',
    name: "Calls the function once for each set of arguments",
    async run(t) {
      const { memoize } = window.answer;
      let calls = 0;
      const add = memoize((a, b) => { calls++; return a + b; });
      t.equal([add(1, 2), add(1, 2), add(2, 1)], [3, 3, 3], 'the results');
      t.equal(calls, 2, 'calls to the function');
    },
  },
  {
    id: 'falsy',
    name: "Caches an undefined result too",
    async run(t) {
      const { memoize } = window.answer;
      let calls = 0;
      const nothing = memoize(() => { calls++; });
      nothing(); nothing();
      t.equal(calls, 1, 'calls to the function');
    },
  },
  {
    id: 'this',
    name: "Keeps this",
    async run(t) {
      const { memoize } = window.answer;
      const basket = { rate: 2, price: memoize(function (n) { return n * this.rate; }) };
      t.equal(basket.price(4), 8, 'the price');
    },
  },
  {
    id: 'throws',
    name: "Does not cache a failure",
    async run(t) {
      const { memoize } = window.answer;
      let calls = 0;
      const flaky = memoize(() => { calls++; if (calls === 1) throw new Error('once'); return 'ok'; });
      try { flaky(); } catch {}
      t.equal(flaky(), 'ok', 'the second call');
    },
  },
];
