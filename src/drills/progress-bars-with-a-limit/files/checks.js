export default [
  {
    id: 'queue',
    name: "Fills three and keeps the rest waiting",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, { limit: 3, duration: 1000 });
      for (let i = 0; i < 5; i++) await t.click(t.get('button', 'Add download', root));
      const values = () => t.all('progressbar', undefined, root).map((b) => Number(b.getAttribute('aria-valuenow')));
      t.equal(values(), [0, 0, 0, 0, 0], 'at first');
      await t.tick(500);
      t.equal(values(), [50, 50, 50, 0, 0], 'half way');
      await t.tick(1000);
      t.equal(values(), [100, 100, 100, 50, 50], 'the next two');
      t.get('progressbar', 'Download 5', root);
    },
  },
  {
    id: 'one',
    name: "Respects a limit of one",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, { limit: 1, duration: 100 });
      await t.click(t.get('button', 'Add download', root));
      await t.click(t.get('button', 'Add download', root));
      await t.tick(150);
      t.equal(t.all('progressbar', undefined, root).map((b) => Number(b.getAttribute('aria-valuenow'))), [100, 50], 'one after the other');
    },
  },
];
