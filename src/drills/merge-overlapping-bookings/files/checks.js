export default [
  {
    id: 'join',
    name: "Joins overlapping and touching ranges in any order",
    async run(t) {
      const { merge } = window.answer;
      t.equal(merge([[8, 10], [1, 3], [3, 5], [9, 12]]), [[1, 5], [8, 12]], 'the ranges');
    },
  },
  {
    id: 'inside',
    name: "Keeps the longer end when one range holds another",
    async run(t) {
      const { merge } = window.answer;
      t.equal(merge([[1, 10], [2, 3]]), [[1, 10]], 'the ranges');
      t.equal(merge([]), [], 'no bookings');
    },
  },
  {
    id: 'input',
    name: "Leaves the input as it was",
    async run(t) {
      const { merge } = window.answer;
      const input = [[5, 6], [1, 9]];
      t.equal(merge(input), [[1, 9]], 'the ranges');
      t.equal(input, [[5, 6], [1, 9]], 'the input');
    },
  },
];
