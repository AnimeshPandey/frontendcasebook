export default [
  {
    id: 'lengths',
    name: "Finds the length",
    async run(t) {
      const { longestPalindromeLength } = window.answer;
      t.equal([longestPalindromeLength('bbbab'), longestPalindromeLength('cbbd'), longestPalindromeLength('abc'), longestPalindromeLength(''), longestPalindromeLength('a\u{1F600}a')], [4, 2, 1, 0, 3], 'the lengths');
    },
  },
  {
    id: 'long',
    name: "Handles a long text",
    async run(t) {
      const { longestPalindromeLength } = window.answer;
      t.equal(longestPalindromeLength('ab'.repeat(500)), 999, 'the length');
    },
  },
];
