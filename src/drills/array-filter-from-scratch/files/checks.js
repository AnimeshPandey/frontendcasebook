export default [
  {
    id: 'keeps',
    name: "Keeps matching values in order",
    async run(t) {
      const { filter } = window.answer;
      t.equal(filter([1, 2, 3, 4], (v) => v % 2 === 0), [2, 4], 'the result');
    },
  },
  {
    id: 'args',
    name: "Passes index and array, and uses thisArg",
    async run(t) {
      const { filter } = window.answer;
      t.equal(filter([5, 6, 7], function (v, i, a) { return i < this.limit && a.length === 3; }, { limit: 2 }), [5, 6], 'the result');
    },
  },
  {
    id: 'holes',
    name: "Skips holes, and ignores items added during the run",
    async run(t) {
      const { filter } = window.answer;
      let calls = 0;
      const src = [1, , 3];
      filter(src, (v) => { calls++; src.push(9); return true; });
      t.equal(calls, 2, 'calls');
    },
  },
];
