export default [
  {
    id: 'idle',
    name: "Counts idle slots",
    async run(t) {
      const { slots } = window.answer;
      t.equal(slots(['a', 'a', 'a', 'b', 'b', 'b'], 2), 8, 'slots');
      t.equal(slots(['a', 'a', 'a'], 3), 9, 'one kind');
    },
  },
  {
    id: 'full',
    name: "Never needs fewer slots than jobs",
    async run(t) {
      const { slots } = window.answer;
      t.equal(slots(['a', 'b', 'c', 'd', 'e', 'a'], 1), 6, 'slots');
      t.equal(slots(['a', 'a', 'b'], 0), 3, 'no gap');
    },
  },
  {
    id: 'empty',
    name: "Needs no time for no jobs",
    async run(t) {
      const { slots } = window.answer;
      t.equal(slots([], 4), 0, 'slots');
    },
  },
];
