export default [
  {
    id: 'lengths',
    name: "Finds the length",
    async run(t) {
      const { longestPalindromeLength } = window.answer;
      t.equal([longestPalindromeLength('bbbab'), longestPalindromeLength('cbbd'), longestPalindromeLength('abc'), longestPalindromeLength('')], [4, 2, 1, 0], 'the lengths');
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
