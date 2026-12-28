export default [
  {
    id: 'quiet',
    name: "Runs once after quiet, with the latest arguments",
    async run(t) {
      const { debounce } = window.answer;
      const seen = [];
      const d = debounce((x) => seen.push(x), 100);
      d(1); await t.tick(60); d(2); await t.tick(60);
      t.equal(seen, [], 'still busy');
      await t.tick(100);
      t.equal(seen, [2], 'after quiet');
    },
  },
  {
    id: 'control',
    name: "Cancels and flushes",
    async run(t) {
      const { debounce } = window.answer;
      const seen = [];
      const d = debounce((x) => seen.push(x), 100);
      d('a'); d.cancel(); d.flush();
      await t.tick(200);
      t.equal(seen, [], 'cancelled');
      d('b'); d.flush(); d.flush();
      await t.tick(200);
      t.equal(seen, ['b'], 'flushed once');
    },
  },
  {
    id: 'this',
    name: "Keeps this",
    async run(t) {
      const { debounce } = window.answer;
      const box = { name: 'box', got: '', save: debounce(function () { this.got = this.name; }, 10) };
      box.save();
      await t.tick(20);
      t.equal(box.got, 'box', 'this');
    },
  },
];
