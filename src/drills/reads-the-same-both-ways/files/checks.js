export default [
  {
    id: 'yes',
    name: "Accepts sentences",
    async run(t) {
      const { isPalindrome } = window.answer;
      t.equal([isPalindrome('A man, a plan, a canal: Panama'), isPalindrome('No lemon, no melon!'), isPalindrome(''), isPalindrome('\u03a3\u0391\u03a3')], [true, true, true, true], 'the answers');
    },
  },
  {
    id: 'no',
    name: "Rejects others and keeps digits",
    async run(t) {
      const { isPalindrome } = window.answer;
      t.equal([isPalindrome('frontend'), isPalindrome('1a2')], [false, false], 'the answers');
    },
  },
];
