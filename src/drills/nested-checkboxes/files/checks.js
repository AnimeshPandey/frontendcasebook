export default [
  {
    id: 'down',
    name: "A parent sets everything under it",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [{ label: 'Fruit', children: [{ label: 'Apple' }, { label: 'Citrus', children: [{ label: 'Lime' }] }] }]);
      const box = (name) => t.get('checkbox', name, root);
      await t.click(box('Fruit'));
      t.equal([box('Apple').checked, box('Citrus').checked, box('Lime').checked], [true, true, true], 'all checked');
      await t.click(box('Fruit'));
      t.equal(box('Lime').checked, false, 'all cleared');
    },
  },
  {
    id: 'up',
    name: "Parents show all, none or some at every depth",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, [{ label: 'Fruit', children: [{ label: 'Apple' }, { label: 'Citrus', children: [{ label: 'Lime' }, { label: 'Lemon' }] }] }]);
      const box = (name) => t.get('checkbox', name, root);
      const state = (name) => (box(name).indeterminate ? 'some' : box(name).checked ? 'all' : 'none');
      await t.click(box('Lime'));
      t.equal([state('Citrus'), state('Fruit')], ['some', 'some'], 'after one');
      await t.click(box('Lemon'));
      t.equal([state('Citrus'), state('Fruit')], ['all', 'some'], 'after both');
      await t.click(box('Apple'));
      t.equal([state('Citrus'), state('Fruit')], ['all', 'all'], 'after all');
      await t.click(box('Lime'));
      await t.click(box('Lemon'));
      await t.click(box('Apple'));
      t.equal([state('Citrus'), state('Fruit')], ['none', 'none'], 'after clearing');
    },
  },
];
