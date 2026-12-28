export default [
  {
    id: 'pieces',
    name: "Cuts into pieces, the last one shorter",
    async run(t) {
      const { chunk } = window.answer;
      t.equal(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]], 'the chunks');
      t.equal(chunk([], 3), [], 'an empty list');
    },
  },
  {
    id: 'bad',
    name: "Refuses a size that would never finish",
    async run(t) {
      const { chunk } = window.answer;
      const names = [0, -1, 1.5, NaN].map((size) => { try { chunk([1], size); return 'accepted'; } catch (e) { return e.name; } });
      t.equal(names, ['RangeError', 'RangeError', 'RangeError', 'RangeError'], 'what each bad size does');
    },
  },
];
