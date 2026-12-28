export default [
  {
    id: 'splits',
    name: "Answers correctly when greedy choices fail",
    async run(t) {
      const { canSplit } = window.answer;
      t.equal(canSplit('frontendcase', ['front', 'end', 'case', 'frontend']), true, 'yes');
      t.equal(canSplit('catsandog', ['cats', 'dog', 'sand', 'and', 'cat']), false, 'no');
      t.equal(canSplit('aaab', ['a', 'aa', 'aaab']), true, 'a long last word');
    },
  },
  {
    id: 'empty',
    name: "Handles empty inputs",
    async run(t) {
      const { canSplit } = window.answer;
      t.equal([canSplit('', []), canSplit('a', [])], [true, false], 'the answers');
    },
  },
  {
    id: 'hard',
    name: "Does not blow up on a bad case",
    async run(t) {
      const { canSplit } = window.answer;
      t.equal(canSplit('a'.repeat(200) + 'b', ['a', 'aa', 'aaa', 'aaaa']), false, 'the answer');
    },
  },
];
