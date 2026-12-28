export default [
  {
    id: 'plain',
    name: "Numbers in order with a caption",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, 2, 3);
      t.get('table', '2 x 3 table', root);
      t.equal([...root.querySelectorAll('tr')].map((tr) => [...tr.cells].map((td) => t.text(td)).join(' ')), ['1 2 3', '4 5 6'], 'rows');
    },
  },
  {
    id: 'zigzag',
    name: "Reverses every second row and replaces the old table",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, 2, 2);
      window.answer.mount(root, 3, 3, true);
      t.equal(root.querySelectorAll('table').length, 1, 'tables');
      t.equal([...root.querySelectorAll('tr')].map((tr) => [...tr.cells].map((td) => t.text(td)).join(' ')), ['1 2 3', '6 5 4', '7 8 9'], 'rows');
    },
  },
];
