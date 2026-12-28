export default [
  {
    id: 'filters',
    name: "Filters at every depth and removes empty branches",
    async run(t) {
      const { prune } = window.answer;
      const out = prune({ a: 1, b: { c: 'x', d: { e: 'y' } }, f: [2, 'z', [3]] }, (v) => typeof v === 'number');
      t.equal([Object.keys(out).sort(), out.a, out.f], [['a', 'f'], 1, [2, [3]]], 'the result');
    },
  },
  {
    id: 'keys',
    name: "Passes keys and indexes",
    async run(t) {
      const { prune } = window.answer;
      t.equal(prune([10, 11, 12], (v, i) => i !== 1), [10, 12], 'by index');
      t.equal(Object.keys(prune({ id: 1, secret: 2 }, (v, k) => k !== 'secret')), ['id'], 'by key');
    },
  },
  {
    id: 'input',
    name: "Keeps the input, and returns an empty top level",
    async run(t) {
      const { prune } = window.answer;
      const input = { a: { b: null } };
      t.equal(prune(input, () => false), {}, 'all removed');
      t.equal(input, { a: { b: null } }, 'the input');
    },
  },
];
