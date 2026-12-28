export default [
  {
    id: 'paths',
    name: "Joins keys with dots",
    async run(t) {
      const { flatten } = window.answer;
      const out = flatten({ a: { b: 1, c: { d: 'x' } }, e: false });
      t.equal(Object.keys(out).sort(), ['a.b', 'a.c.d', 'e'], 'the keys');
      t.equal([out['a.b'], out['a.c.d'], out.e], [1, 'x', false], 'the values');
    },
  },
  {
    id: 'leaves',
    name: "Treats arrays, dates, null and empty objects as leaves",
    async run(t) {
      const { flatten } = window.answer;
      const out = flatten({ list: [1, { a: 2 }], when: new Date(0), none: null, empty: {} });
      t.equal(Object.keys(out).sort(), ['empty', 'list', 'none', 'when'], 'the keys');
      t.equal(out.when instanceof Date, true, 'the date');
    },
  },
  {
    id: 'root',
    name: "Returns an empty object for empty settings",
    async run(t) {
      const { flatten } = window.answer;
      t.equal(flatten({}), {}, 'the result');
      t.equal(flatten({ '': 5 })[''], 5, 'an empty key');
    },
  },
];
