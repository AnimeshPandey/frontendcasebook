export function matching(rootA, rootB, node) {
  const path = [];
  let at = node;
  while (at && at !== rootA) {
    const parent = at.parentElement;
    if (!parent) return null;
    path.push(Array.prototype.indexOf.call(parent.children, at));
    at = parent;
  }
  return at ? path.reduceRight((el, i) => el.children[i], rootB) : null;
}
