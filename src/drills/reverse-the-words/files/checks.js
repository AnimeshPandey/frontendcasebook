export default [
  {
    id: 'order',
    name: "Reverses the order and keeps punctuation with its word",
    async run(t) {
      const { reverseWords } = window.answer;
      t.equal(reverseWords('ship it, today'), 'today it, ship', 'the text');
    },
  },
  {
    id: 'spaces',
    name: "Tidies spaces, tabs and new lines",
    async run(t) {
      const { reverseWords } = window.answer;
      t.equal(reverseWords('  one \t two\nthree  '), 'three two one', 'the text');
      t.equal(reverseWords('   '), '', 'only spaces');
    },
  },
];
