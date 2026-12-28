export default [
  {
    id: 'run',
    name: "Finds the unbroken stretch",
    async run(t) {
      const { sharedRun } = window.answer;
      t.equal(sharedRun('/users/42/orders', '/admin/42/orders'), '/42/orders', 'paths');
      t.equal(sharedRun('abcdxyz', 'xyzabcd'), 'abcd', 'two runs');
    },
  },
  {
    id: 'none',
    name: "Returns an empty string when nothing is shared",
    async run(t) {
      const { sharedRun } = window.answer;
      t.equal([sharedRun('abc', 'xyz'), sharedRun('', 'a'), sharedRun('\u{1F600}', '\u{1F601}')], ['', '', ''], 'the results');
    },
  },
];
