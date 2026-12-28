export function byTag(root, tag) {
  const want = tag.toLowerCase();
  const found = [];
  const stack = [...root.children].reverse();
  while (stack.length) {
    const el = stack.pop();
    if (want === '*' || el.localName.toLowerCase() === want) found.push(el);
    for (let i = el.children.length - 1; i >= 0; i--) stack.push(el.children[i]);
  }
  return found;
}
