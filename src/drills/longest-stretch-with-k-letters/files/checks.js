export default [
  {
    id: 'window',
    name: "Finds the earliest longest stretch",
    async run(t) {
      const { longest } = window.answer;
      t.equal(longest('eceba', 2), 'ece', 'two kinds');
      t.equal(longest('aabbcc', 1), 'aa', 'a tie');
    },
  },
  {
    id: 'edges',
    name: "Handles zero and a large k",
    async run(t) {
      const { longest } = window.answer;
      t.equal([longest('abc', 0), longest('abc', 9), longest('', 2), longest('\u{1F600}', 1)], ['', 'abc', '', '\u{1F600}'], 'the results');
    },
  },
  {
    id: 'long',
    name: "Handles a long text",
    async run(t) {
      const { longest } = window.answer;
      t.equal(longest('ab'.repeat(100000), 2).length, 200000, 'the length');
    },
  },
];
