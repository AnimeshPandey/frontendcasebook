export default [
  {
    id: 'gaps',
    name: "Fills gaps from the left",
    async run(t) {
      const { curry, _ } = window.answer;
      const join = curry((a, b, c) => [a, b, c].join(''));
      t.equal([join('a')('b')('c'), join(_, 'b')('a')('c'), join(_, _, 'c')(_, 'b')('a'), join(_)(_)('a', 'b', 'c')], ['abc', 'abc', 'abc', 'abc'], 'the results');
    },
  },
  {
    id: 'reuse',
    name: "A held gap can be filled twice",
    async run(t) {
      const { curry, _ } = window.answer;
      const minus = curry((a, b) => a - b);
      const fromTen = minus(_, 10);
      t.equal([fromTen(25), fromTen(12)], [15, 2], 'both results');
    },
  },
  {
    id: 'wait',
    name: "Waits while a needed position is open",
    async run(t) {
      const { curry, _ } = window.answer;
      const sum = curry((...n) => n.reduce((a, b) => a + b, 0), 3);
      const open = sum(1, _, 3, 4);
      t.equal(typeof open, 'function', 'still waiting');
      t.equal(open(2), 10, 'once filled, extras included');
    },
  },
];
