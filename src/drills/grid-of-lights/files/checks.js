export default [
  {
    id: 'reverse',
    name: "Goes out in the reverse of the order lit",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [[1, 1], [0, 1]], 100);
      const cell = (n) => t.get('button', `Cell ${n}`, root);
      const lit = () => t.all('button', undefined, root).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => t.name(b).slice(5)).join();
      t.equal(t.all('button', undefined, root).length, 3, 'cells');
      await t.click(cell(2)); await t.click(cell(2)); await t.click(cell(3));
      t.equal(lit(), '2,3', 'two lit');
      await t.click(cell(1));
      await t.tick(150);
      t.equal(lit(), '2,3', 'the last goes first');
      await t.tick(100);
      t.equal(lit(), '2', 'then the one before');
    },
  },
  {
    id: 'lock',
    name: "Ignores presses while playing, then starts again",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [[1, 1]], 100);
      const cell = (n) => t.get('button', `Cell ${n}`, root);
      const lit = () => t.all('button', undefined, root).filter((b) => b.getAttribute('aria-pressed') === 'true').length;
      await t.click(cell(1)); await t.click(cell(2));
      await t.tick(150);
      await t.click(cell(2));
      t.equal(lit(), 1, 'the press is ignored');
      await t.tick(200);
      t.equal(lit(), 0, 'all out');
      await t.click(cell(2));
      t.equal(lit(), 1, 'works again');
    },
  },
];
