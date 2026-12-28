export default [
  {
    id: 'deep',
    name: "Finds a deep element and the root",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<div><p>a</p><ul><li>b</li><li><span>c</span></li></ul></div>';
      const a = root.firstElementChild;
      const b = a.cloneNode(true);
      const found = window.answer.matching(a, b, a.querySelector('span'));
      t.ok(found === b.querySelector('span'), 'the span in the copy');
      t.ok(window.answer.matching(a, b, a) === b, 'the root');
    },
  },
  {
    id: 'outside',
    name: "Returns null for a node outside the first tree",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const a = document.createElement('div');
      t.ok(window.answer.matching(a, a.cloneNode(), root) === null, 'null', { actual: 'something else' });
    },
  },
];
