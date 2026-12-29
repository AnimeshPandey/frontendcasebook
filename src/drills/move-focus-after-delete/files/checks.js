export default [
  {
    id: 'next',
    name: "Focus moves to the next row, then the previous",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, ['a.txt', 'b.txt', 'c.txt', 'd.txt']);
      const press = async (name) => { const b = t.get('button', `Delete ${name}`, root); b.focus(); await t.click(b); };
      await press('b.txt');
      t.equal(t.name(document.activeElement), 'Delete c.txt', 'focus after deleting a middle row');
      await press('d.txt');
      t.equal(t.name(document.activeElement), 'Delete c.txt', 'focus after deleting the last row');
    },
  },
  {
    id: 'empty',
    name: "The heading takes focus when the list is empty",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, ['a.txt']);
      await t.click(t.get('button', 'Delete a.txt', root));
      t.equal(document.activeElement?.textContent, 'Files', 'focus on the heading');
    },
  },
  {
    id: 'says',
    name: "Says what happened",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, ['a.txt', 'b.txt']);
      t.get('status', undefined, root);
      await t.click(t.get('button', 'Delete a.txt', root));
      t.ok(t.said().includes('a.txt deleted'), 'the announcement');
    },
  },
];
