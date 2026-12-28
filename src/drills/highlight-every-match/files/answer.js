export function highlight(root, query) {
  for (const mark of root.querySelectorAll('mark[data-found]')) mark.replaceWith(...mark.childNodes);
  root.normalize();
  if (!query) return 0;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(${escaped})`, 'giu');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement.closest('script, style, textarea, svg')) nodes.push(walker.currentNode);
  }
  let count = 0;
  for (const node of nodes) {
    const parts = node.data.split(pattern);
    if (parts.length === 1) continue;
    node.replaceWith(...parts.map((part, i) => {
      if (i % 2 === 0) return part;
      count++;
      const mark = document.createElement('mark');
      mark.dataset.found = '';
      mark.textContent = part;
      return mark;
    }));
  }
  return count;
}
