export default [
  {
    id: 'closed',
    name: "Sorts folders first and starts closed",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [{ name: 'b.txt' }, { name: 'src', children: [{ name: 'main.js' }] }, { name: 'a.txt' }, { name: 'docs', children: [] }]);
      t.equal(t.all('listitem', undefined, root).map((li) => t.text(li.firstChild)), ['docs', 'src', 'a.txt', 'b.txt'], 'what is visible');
    },
  },
  {
    id: 'open',
    name: "Opens and closes a folder",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [{ name: 'src', children: [{ name: 'lib', children: [{ name: 'deep.js' }] }] }]);
      const src = t.get('button', 'src', root);
      t.equal(src.getAttribute('aria-expanded'), 'false', 'at first');
      await t.click(src);
      await t.click(t.get('button', 'lib', root));
      t.equal([src.getAttribute('aria-expanded'), t.all('listitem', undefined, root).length], ['true', 3], 'opened');
      await t.click(src);
      t.equal(t.all('listitem', undefined, root).length, 1, 'closed again');
    },
  },
];
