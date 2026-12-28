export default [
  {
    id: 'order',
    name: "Matches in document order, not the root",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.className = 'a';
      root.innerHTML = '<p class="a" id="1"><b class="  b   a " id="2"></b></p><i class="ab" id="3"></i><u class="a" id="4"></u>';
      t.equal(window.answer.byClass(root, 'a').map((el) => el.id), ['1', '2', '4'], 'ids');
    },
  },
  {
    id: 'all',
    name: "Needs every name, in any order",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<p class="x y" id="1"></p><p class="x" id="2"></p><p class="y z x" id="3"></p>';
      t.equal(window.answer.byClass(root, ' y  x ').map((el) => el.id), ['1', '3'], 'ids');
      t.equal(window.answer.byClass(root, '').length, 0, 'empty names');
    },
  },
];
