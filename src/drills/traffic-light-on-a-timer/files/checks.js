export default [
  {
    id: 'cycle',
    name: "Changes at the right moments and repeats",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, { red: 300, green: 200, yellow: 100 });
      const now = () => t.text(t.get('status', undefined, root));
      const seen = [now()];
      for (const wait of [250, 100, 200, 100]) { await t.tick(wait); seen.push(now()); }
      t.equal(seen, ['Red', 'Red', 'Green', 'Yellow', 'Red'], 'the colours');
    },
  },
  {
    id: 'stop',
    name: "Stops",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const stop = window.answer.mount(root, { red: 100, green: 100, yellow: 100 });
      await t.tick(150);
      stop();
      await t.tick(1000);
      t.equal(t.text(t.get('status', undefined, root)), 'Green', 'the colour');
    },
  },
];
