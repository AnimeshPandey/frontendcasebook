export default [
  {
    id: 'words',
    name: "Matches and rejects",
    async run(t) {
      const { isAnagram } = window.answer;
      t.equal([isAnagram('listen', 'silent'), isAnagram('rat', 'car'), isAnagram('aab', 'abb')], [true, false, false], 'the answers');
    },
  },
  {
    id: 'clean',
    name: "Ignores case, spaces and punctuation",
    async run(t) {
      const { isAnagram } = window.answer;
      t.equal(isAnagram('Dormitory', 'Dirty room!'), true, 'the answer');
    },
  },
  {
    id: 'unicode',
    name: "Handles accented letters typed two ways",
    async run(t) {
      const { isAnagram } = window.answer;
      t.equal(isAnagram('\u00e9a', 'ae\u0301'), true, 'the answer');
      t.equal(isAnagram('\u0391\u03a3', '\u03a3\u0391'), true, 'Greek capitals');
    },
  },
];
