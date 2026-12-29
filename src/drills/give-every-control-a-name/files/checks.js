export default [
  {
    id: 'box',
    name: "The box has its name",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      t.ok([...t.all('textbox', 'Search orders', root), ...t.all('searchbox', 'Search orders', root)].length === 1, 'a box called Search orders');
      t.ok(root.querySelector('label') || root.querySelector('input').hasAttribute('aria-label') || root.querySelector('input').hasAttribute('aria-labelledby'), 'a name that does not rest on the placeholder');
    },
  },
  {
    id: 'buttons',
    name: "Each button says what it does",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      t.get('button', 'Search', root);
      t.get('button', 'Remove filter: Paid', root);
      t.equal(root.textContent.includes('🔍') && root.textContent.includes('×'), true, 'the symbols are still shown');
    },
  },
];
