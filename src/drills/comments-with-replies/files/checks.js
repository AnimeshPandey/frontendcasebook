export default [
  {
    id: 'shows',
    name: "Shows the tree",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [{ author: 'Ada', text: 'First', replies: [{ author: 'Bo', text: 'Second', replies: [] }] }]);
      const items = t.all('listitem', undefined, root);
      t.equal(items.length, 2, 'comments');
      t.ok(items[0].contains(items[1]), 'the reply inside its parent');
    },
  },
  {
    id: 'adds',
    name: "Adds comments and replies in the right place",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const data = [{ author: 'Ada', text: 'First', replies: [] }, { author: 'Cy', text: 'Other', replies: [] }];
      window.answer.mount(root, data);
      await t.type(t.get('textbox', 'Add a comment', root), 'Top');
      await t.click(t.get('button', 'Comment', root));
      await t.click(t.get('button', 'Reply to Ada', root));
      await t.type(t.get('textbox', 'Reply to Ada', root), '<i>Nested</i>');
      await t.click(t.get('button', 'Post reply', root));
      const items = t.all('listitem', undefined, root);
      t.equal(items.length, 4, 'comments');
      t.ok(items[0].contains(items[1]) && t.text(items[1]).includes('<i>Nested</i>'), 'the reply under Ada, as text');
      t.ok(t.text(items[3]).includes('Top'), 'the new comment last');
      t.equal(t.all('textbox', 'Reply to Ada', root).length, 0, 'the form closes');
      t.equal([data.length, data[0].replies.length], [2, 0], 'the data');
    },
  },
  {
    id: 'blank',
    name: "Ignores blank text",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, []);
      await t.type(t.get('textbox', 'Add a comment', root), '   ');
      await t.click(t.get('button', 'Comment', root));
      t.equal(t.all('listitem', undefined, root).length, 0, 'comments');
    },
  },
];
