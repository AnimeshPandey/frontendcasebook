export default [
  {
    id: 'sheet',
    name: "Sees styles from a stylesheet and inline",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<style>.warn { color: rgb(200, 0, 0); text-align: center }</style><p class="warn" id="1">a</p><p style="color: rgb(200, 0, 0)" id="2">b</p><p id="3">c</p>';
      t.equal(window.answer.byStyle(root, 'color', 'rgb(200, 0, 0)').map((el) => el.id), ['1', '2'], 'ids');
      t.equal(window.answer.byStyle(root, 'text-align', 'center').map((el) => el.id), ['1'], 'hyphenated name');
    },
  },
  {
    id: 'inherit',
    name: "Includes inherited values",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<div style="visibility: hidden" id="1"><span id="2">a</span></div><span id="3">b</span>';
      t.equal(window.answer.byStyle(root, 'visibility', 'hidden').map((el) => el.id), ['1', '2'], 'ids');
    },
  },
];
