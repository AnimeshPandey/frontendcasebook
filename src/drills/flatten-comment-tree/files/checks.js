export default [
  {
    id: 'order',
    name: "Keeps reading order and depth",
    async run(t) {
      const { flatten } = window.answer;
      const thread = [{ id: 1, text: 'a', replies: [{ id: 2, text: 'b', replies: [{ id: 3, text: 'c', replies: [] }] }] }, { id: 4, text: 'd', replies: [] }];
      t.equal(flatten(thread).map((r) => [r.id, r.text, r.depth]), [[1, 'a', 0], [2, 'b', 1], [3, 'c', 2], [4, 'd', 0]], 'id, text and depth');
    },
  },
  {
    id: 'input',
    name: "Leaves the input as it was",
    async run(t) {
      const { flatten } = window.answer;
      const thread = [{ id: 1, text: 'a', replies: [{ id: 2, text: 'b', replies: [] }] }];
      const before = JSON.stringify(thread);
      t.equal(flatten(thread).length, 2, 'the number of rows');
      t.equal(JSON.stringify(thread), before, 'the input');
    },
  },
  {
    id: 'deep',
    name: "Handles a very deep thread",
    async run(t) {
      const { flatten } = window.answer;
      let thread = [];
      for (let i = 0; i < 50000; i++) thread = [{ id: i, text: '', replies: thread }];
      t.equal(flatten(thread).at(-1).depth, 49999, 'the last depth');
    },
  },
];
