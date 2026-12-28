export default [
  {
    id: 'groups',
    name: "Groups in first appearance order",
    async run(t) {
      const { groupByUser } = window.answer;
      const out = groupByUser([{ userId: 7, title: 'a', done: false }, { userId: 2, title: 'b', done: true }, { userId: 7, title: 'c', done: true }]);
      t.equal(out.map((g) => [g.userId, g.titles.join(','), g.open]), [[7, 'a,c', 1], [2, 'b', 0]], 'the groups');
      t.equal(groupByUser([]), [], 'no todos');
    },
  },
];
