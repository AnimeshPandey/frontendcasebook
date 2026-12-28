export default [
  {
    id: 'order',
    name: "Matches in document order, ignoring case",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<section><li id="1"></li><ul><li id="2"></li></ul></section><li id="3"></li>';
      t.equal(window.answer.byTag(root, 'LI').map((el) => el.id), ['1', '2', '3'], 'ids');
      t.equal(window.answer.byTag(root, '*').length, 5, 'all descendants');
    },
  },
  {
    id: 'deep',
    name: "Handles a very deep tree",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      let at = document.createElement('div');
      const top = at;
      for (let i = 0; i < 20000; i++) at = at.appendChild(document.createElement('div'));
      at.appendChild(document.createElement('em'));
      t.equal(window.answer.byTag(top, 'em').length, 1, 'found');
    },
  },
];
