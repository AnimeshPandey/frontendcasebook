export default [
  {
    id: 'win',
    name: "Declares a win on an anti diagonal and then stops",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, 3);
      const cell = (r, c) => t.get('button', new RegExp(`^Row ${r} column ${c},`), root);
      const status = () => t.text(t.get('status', undefined, root));
      t.equal(status(), 'X to move', 'at the start');
      for (const [r, c] of [[1, 3], [1, 1], [2, 2], [1, 2], [3, 1]]) await t.click(cell(r, c));
      t.equal(status(), 'X wins', 'the status');
      await t.click(cell(3, 3));
      t.equal(t.name(cell(3, 3)), 'Row 3 column 3, empty', 'after the game');
    },
  },
  {
    id: 'draw',
    name: "Ignores taken squares and finds a draw",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, 3);
      const cell = (r, c) => t.get('button', new RegExp(`^Row ${r} column ${c},`), root);
      await t.click(cell(1, 1));
      await t.click(cell(1, 1));
      t.equal(t.name(cell(1, 1)), 'Row 1 column 1, X', 'the square');
      for (const [r, c] of [[1, 2], [1, 3], [2, 2], [2, 1], [2, 3], [3, 2], [3, 1], [3, 3]]) await t.click(cell(r, c));
      t.equal(t.text(t.get('status', undefined, root)), 'Draw', 'the status');
    },
  },
  {
    id: 'size',
    name: "Works for other sizes",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, 4);
      t.equal(t.all('button', undefined, root).length, 16, 'squares');
      const cell = (r, c) => t.get('button', new RegExp(`^Row ${r} column ${c},`), root);
      for (const [r, c] of [[1, 1], [2, 1], [1, 2], [2, 2], [1, 3], [2, 3]]) await t.click(cell(r, c));
      t.equal(t.text(t.get('status', undefined, root)), 'X to move', 'three in a row is not enough');
      await t.click(cell(1, 4));
      t.equal(t.text(t.get('status', undefined, root)), 'X wins', 'four is');
    },
  },
];
