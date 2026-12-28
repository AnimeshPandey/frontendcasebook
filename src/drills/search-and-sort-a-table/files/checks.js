export default [
  {
    id: 'sort',
    name: "Sorts numbers as numbers, both ways",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const people = [{ name: 'Mia', age: 30 }, { name: 'bo', age: 4 }, { name: 'Ada', age: 100 }];
      window.answer.mount(root, people);
      const names = () => [...root.querySelectorAll('tbody tr')].filter((tr) => !tr.hidden).map((tr) => t.text(tr.cells[0])).join(' ');
      await t.click(t.get('button', 'Age', root));
      t.equal(names(), 'bo Mia Ada', 'ascending');
      await t.click(t.get('button', 'Age', root));
      t.equal(names(), 'Ada Mia bo', 'descending');
      t.equal([...root.querySelectorAll('th')].map((th) => th.getAttribute('aria-sort') ?? 'none'), ['none', 'descending'], 'aria-sort');
      await t.click(t.get('button', 'Name', root));
      t.equal(names(), 'Ada bo Mia', 'by name');
      t.equal(people.map((p) => p.name).join(' '), 'Mia bo Ada', 'the data');
    },
  },
  {
    id: 'search',
    name: "Filters, counts and keeps the sort",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [{ name: 'Nina', age: 9 }, { name: 'Omar', age: 40 }, { name: 'Ines', age: 20 }]);
      await t.click(t.get('button', 'Age', root));
      await t.type(t.get('searchbox', 'Search by name', root), 'IN');
      t.equal([...root.querySelectorAll('tbody tr')].filter((tr) => !tr.hidden).map((tr) => t.text(tr.cells[0])).join(' '), 'Nina Ines', 'rows');
      t.equal(t.text(t.get('status', undefined, root)), '2 of 3 people', 'status');
    },
  },
];
