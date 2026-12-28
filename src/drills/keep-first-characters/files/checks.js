export default [
  {
    id: 'first',
    name: "Keeps the first of each",
    async run(t) {
      const { unique } = window.answer;
      t.equal(unique('programming'), 'progamin', 'the text');
      t.equal(unique('aAaA'), 'aA', 'case matters');
    },
  },
  {
    id: 'emoji',
    name: "Keeps emoji whole",
    async run(t) {
      const { unique } = window.answer;
      t.equal(unique('\u{1F600}\u{1F601}\u{1F600}'), '\u{1F600}\u{1F601}', 'the text');
    },
  },
];
