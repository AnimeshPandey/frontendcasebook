export function mount(root, items) {
  const render = (list, parent) => {
    const ul = document.createElement('ul');
    const nodes = list.map(({ label, children = [] }) => {
      const li = ul.appendChild(document.createElement('li'));
      const wrap = li.appendChild(document.createElement('label'));
      const box = wrap.appendChild(document.createElement('input'));
      box.type = 'checkbox';
      wrap.append(` ${label}`);
      const node = { box, parent, children: [] };
      if (children.length) {
        const [sub, nested] = render(children, node);
        li.append(sub);
        node.children = nested;
      }
      box.addEventListener('change', () => {
        down(node, box.checked);
        for (let up = node.parent; up; up = up.parent) refresh(up);
      });
      return node;
    });
    return [ul, nodes];
  };
  const down = (node, checked) => {
    node.box.checked = checked;
    node.box.indeterminate = false;
    node.children.forEach((child) => down(child, checked));
  };
  const refresh = (node) => {
    const all = node.children.every((c) => c.box.checked);
    node.box.checked = all;
    node.box.indeterminate = !all && node.children.some((c) => c.box.checked || c.box.indeterminate);
  };
  root.replaceChildren(render(items, null)[0]);
}
