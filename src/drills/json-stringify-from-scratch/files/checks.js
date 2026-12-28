export default [
  {
    id: 'same',
    name: "Matches the built in",
    async run(t) {
      const { stringify } = window.answer;
      const values = [1, 'a"\n', true, null, [1, [2, {}]], { a: 1, b: [null], c: 'x' }, NaN, -0, [undefined, () => 1, Symbol('s')], { u: undefined, f() {}, n: Infinity }, new Date(0), { toJSON: () => ({ z: 1 }) }, [, 1], new Number(3), new Map([[1, 2]])];
      t.equal(values.map((v) => stringify(v)), values.map((v) => JSON.stringify(v)), 'the text');
    },
  },
  {
    id: 'nothing',
    name: "Returns undefined for values JSON cannot hold",
    async run(t) {
      const { stringify } = window.answer;
      t.equal([stringify(undefined), stringify(() => 1)].map((v) => typeof v), ['undefined', 'undefined'], 'types');
    },
  },
  {
    id: 'throws',
    name: "Throws for cycles and BigInt, not for shared objects",
    async run(t) {
      const { stringify } = window.answer;
      const name = (v) => { try { stringify(v); return 'no error'; } catch (e) { return e.name; } };
      const loop = { a: [] };
      loop.a.push(loop);
      const shared = { s: 1 };
      t.equal([name(loop), name({ n: 1n }), stringify([shared, shared])], ['TypeError', 'TypeError', '[{"s":1},{"s":1}]'], 'the outcomes');
    },
  },
];
