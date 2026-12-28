export default [
  {
    id: 'values',
    name: "Passes value, index and array",
    async run(t) {
      const { map } = window.answer;
      const src = [10, 20];
      t.equal(map(src, (v, i, a) => v + i + a.length), [12, 23], 'the result');
      t.equal(src, [10, 20], 'the source');
    },
  },
  {
    id: 'this',
    name: "Uses thisArg",
    async run(t) {
      const { map } = window.answer;
      t.equal(map([1, 2], function (v) { return v * this.by; }, { by: 3 }), [3, 6], 'the result');
    },
  },
  {
    id: 'holes',
    name: "Skips holes and keeps them",
    async run(t) {
      const { map } = window.answer;
      let calls = 0;
      const out = map([1, , 3], (v) => { calls++; return v; });
      t.equal([calls, out.length, 1 in out], [2, 3, false], 'calls, length, hole');
    },
  },
];
