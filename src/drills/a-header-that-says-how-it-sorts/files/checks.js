export default [
  {
    id: "button",
    name: "Each header holds a button that Tab reaches",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, [['Mug', 9], ['Lamp', 100]]);
      t.equal([...root.querySelectorAll('th button')].map((b) => [t.name(b), b.tabIndex >= 0]), [['Name', true], ['Price', true]], 'header buttons');
    },
  },
  {
    id: "order",
    name: "Both columns sort both ways",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, [['Mug', 9], ['Lamp', 100], ['Desk', 10]]);
      const column = (i) => [...root.querySelectorAll('tbody tr')].map((tr) => tr.cells[i].textContent);
      t.get('button', 'Price', root).focus();
      await t.press('Enter');
      t.equal(column(1), ['9', '10', '100'], 'prices after Enter on Price');
      await t.press('Enter');
      t.equal(column(1), ['100', '10', '9'], 'prices after Enter again');
      await t.click(t.get('button', 'Name', root));
      t.equal(column(0), ['Desk', 'Lamp', 'Mug'], 'names after Name');
      await t.click(t.get('button', 'Name', root));
      t.equal(column(0), ['Mug', 'Lamp', 'Desk'], 'names after Name again');
    },
  },
  {
    id: "says",
    name: "Only the sorted header says which way",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, [['Mug', 9], ['Lamp', 100], ['Desk', 10]]);
      const state = () => [...root.querySelectorAll('th')].map((th) => th.getAttribute('aria-sort') ?? 'none');
      await t.click(t.get('button', 'Price', root));
      t.equal(state(), ['none', 'ascending'], 'after Price');
      await t.click(t.get('button', 'Price', root));
      t.equal(state(), ['none', 'descending'], 'after Price again');
      await t.click(t.get('button', 'Name', root));
      t.equal(state(), ['ascending', 'none'], 'after Name');
    },
  },
];
