export default [
  {
    id: 'counts',
    name: "Counts by position",
    async run(t) {
      const { countPalindromes } = window.answer;
      t.equal([countPalindromes('abc'), countPalindromes('aaa'), countPalindromes('abba'), countPalindromes('')], [3, 6, 6, 0], 'the counts');
    },
  },
];
