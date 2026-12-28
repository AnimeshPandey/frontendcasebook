export default [
  {
    id: 'lines',
    name: "Returns a longest shared list, in order",
    async run(t) {
      const { shared } = window.answer;
      const a = ['a', 'b', 'c', 'b', 'd', 'a', 'b'];
      const b = ['b', 'd', 'c', 'a', 'b', 'a'];
      const out = shared(a, b);
      const inOrder = (list) => { let at = 0; return out.every((x) => (at = list.indexOf(x, at) + 1) > 0); };
      t.equal(out.length, 4, 'the length');
      t.equal([inOrder(a), inOrder(b)], [true, true], 'in order in both');
    },
  },
  {
    id: 'edges',
    name: "Handles identical and unrelated lists",
    async run(t) {
      const { shared } = window.answer;
      t.equal(shared(['x', 'y'], ['x', 'y']), ['x', 'y'], 'identical');
      t.equal(shared(['x'], ['y']), [], 'unrelated');
      t.equal(shared([], ['y']), [], 'empty');
    },
  },
];
