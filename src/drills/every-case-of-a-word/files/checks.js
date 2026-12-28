export default [
  {
    id: 'order',
    name: "Lists every version in order",
    async run(t) {
      const { cases } = window.answer;
      t.equal(cases('a1B'), ['a1b', 'a1B', 'A1b', 'A1B'], 'the list');
    },
  },
  {
    id: 'edges',
    name: "Handles no letters and an empty string",
    async run(t) {
      const { cases } = window.answer;
      t.equal(cases('12'), ['12'], 'digits');
      t.equal(cases(''), [''], 'empty');
    },
  },
  {
    id: 'size',
    name: "Doubles with each letter",
    async run(t) {
      const { cases } = window.answer;
      t.equal(new Set(cases('abcdefghij')).size, 1024, 'how many');
    },
  },
];
