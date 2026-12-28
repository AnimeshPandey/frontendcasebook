export default [
  {
    id: 'both',
    name: "Works with and without a starting value",
    async run(t) {
      const { reduce } = window.answer;
      t.equal([reduce([1, 2, 3], (a, b) => a + b), reduce([1, 2, 3], (a, b) => a + b, 10)], [6, 16], 'the totals');
    },
  },
  {
    id: 'undefined',
    name: "An explicit undefined is a starting value",
    async run(t) {
      const { reduce } = window.answer;
      t.equal(reduce([1, 2], (a, b) => `${a},${b}`, undefined), 'undefined,1,2', 'the text');
    },
  },
  {
    id: 'empty',
    name: "Throws with nothing to start from, and skips holes",
    async run(t) {
      const { reduce } = window.answer;
      const name = (() => { try { reduce([], (a) => a); return 'no error'; } catch (e) { return e.name; } })();
      t.equal(name, 'TypeError', 'the error');
      t.equal(reduce([, 2, , 3], (a, b) => a + b), 5, 'with holes');
    },
  },
];
