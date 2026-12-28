export default [
  {
    id: 'order',
    name: "Keeps reading order and depth",
    async run(t) {
      const { flatten } = window.answer;
      const thread = [{ id: 1, text: 'a', replies: [{ id: 2, text: 'b', replies: [{ id: 3, text: 'c', replies: [] }] }] }, { id: 4, text: 'd', replies: [] }];
      t.equal(flatten(thread), [{ id: 1, text: 'a', depth: 0 }, { id: 2, text: 'b', depth: 1 }, { id: 3, text: 'c', depth: 2 }, { id: 4, text: 'd', depth: 0 }], 'the rows');
    },
  },
  {
    id: 'input',
    name: "Leaves the input as it was",
    async run(t) {
      const { flatten } = window.answer;
      const thread = [{ id: 1, text: 'a', replies: [{ id: 2, text: 'b' }] }];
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
