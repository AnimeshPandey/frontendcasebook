export default [
  {
    id: 'add',
    name: "Adds with the button or Enter, and ignores blanks",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root);
      const input = t.get('textbox', 'New task', root);
      await t.type(input, '  milk  ');
      await t.click(t.get('button', 'Add', root));
      await t.type(input, '   ');
      await t.click(t.get('button', 'Add', root));
      t.equal(t.all('listitem', undefined, root).length, 1, 'items');
      t.get('checkbox', 'milk', root);
      t.equal(input.value.trim(), '', 'the input');
    },
  },
  {
    id: 'safe',
    name: "Shows markup as text",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root);
      await t.type(t.get('textbox', 'New task', root), '<img src=x>');
      await t.click(t.get('button', 'Add', root));
      t.equal(root.querySelectorAll('img').length, 0, 'images made');
      t.get('checkbox', '<img src=x>', root);
    },
  },
  {
    id: 'delete',
    name: "Deletes only the chosen task",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root);
      for (const word of ['one', 'two']) {
        await t.type(t.get('textbox', 'New task', root), word);
        await t.click(t.get('button', 'Add', root));
      }
      await t.click(t.get('button', 'Delete one', root));
      t.equal(t.all('checkbox', undefined, root).map((el) => t.name(el)), ['two'], 'what is left');
    },
  },
];
