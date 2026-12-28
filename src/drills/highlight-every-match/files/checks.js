export default [
  {
    id: 'marks',
    name: "Marks text only, ignoring case",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<p title="cat">Cat <b>concat</b> dog</p><style>.cat{}</style>';
      t.equal(window.answer.highlight(root, 'cat'), 2, 'count');
      t.equal([...root.querySelectorAll('mark')].map((m) => m.textContent), ['Cat', 'cat'], 'marked');
      t.equal([root.querySelector('p').title, root.querySelector('style').textContent], ['cat', '.cat{}'], 'left alone');
    },
  },
  {
    id: 'again',
    name: "Removes old marks and keeps listeners",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<p>banana <button>nana</button></p>';
      let presses = 0;
      root.querySelector('button').addEventListener('click', () => presses++);
      window.answer.highlight(root, 'an');
      t.equal(window.answer.highlight(root, 'na'), 4, 'count');
      t.equal(root.querySelectorAll('mark mark').length, 0, 'nested marks');
      await t.click(root.querySelector('button'));
      t.equal(presses, 1, 'the listener');
      window.answer.highlight(root, '');
      t.equal(root.innerHTML, '<p>banana <button>nana</button></p>', 'as before');
    },
  },
  {
    id: 'special',
    name: "Treats the query as plain text",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.textContent = 'a.b axb (1)';
      t.equal([window.answer.highlight(root, 'a.b'), window.answer.highlight(root, '(1)')], [1, 1], 'counts');
    },
  },
];
