export default [
  {
    id: 'steps',
    name: "Collects five arguments however they arrive",
    async run(t) {
      const { curry } = window.answer;
      const sum = curry((...n) => n.reduce((a, b) => a + b, 0), 5);
      t.equal([sum(1)(2)(3)(4)(5), sum(1, 2)(3)(4, 5), sum(1, 2, 3, 4, 5)], [15, 15, 15], 'the sums');
    },
  },
  {
    id: 'reuse',
    name: "A partly filled function can be used twice",
    async run(t) {
      const { curry } = window.answer;
      const add = curry((a, b) => a + b);
      const addTen = add(10);
      t.equal([addTen(1), addTen(2)], [11, 12], 'both results');
    },
  },
];
