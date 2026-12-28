export function mount(root, shape = [[1, 1, 1], [1, 0, 1], [1, 1, 1]], delay = 300) {
  const grid = document.createElement('div');
  grid.style.cssText = `display:grid;grid-template-columns:repeat(${shape[0].length},3rem);gap:6px`;
  const total = shape.flat().filter(Boolean).length;
  const lit = [];
  let playing = false;
  let n = 0;
  const out = () => {
    lit.pop().setAttribute('aria-pressed', 'false');
    if (lit.length) setTimeout(out, delay);
    else playing = false;
  };
  for (const value of shape.flat()) {
    if (!value) {
      grid.append(document.createElement('span'));
      continue;
    }
    const cell = grid.appendChild(document.createElement('button'));
    cell.type = 'button';
    cell.textContent = ++n;
    cell.setAttribute('aria-label', `Cell ${n}`);
    cell.setAttribute('aria-pressed', 'false');
    cell.addEventListener('click', () => {
      if (playing || cell.getAttribute('aria-pressed') === 'true') return;
      cell.setAttribute('aria-pressed', 'true');
      lit.push(cell);
      if (lit.length === total) {
        playing = true;
        setTimeout(out, delay);
      }
    });
  }
  new MutationObserver((changes) => {
    for (const { target } of changes) target.style.outline = target.getAttribute('aria-pressed') === 'true' ? '3px solid' : '';
  }).observe(grid, { subtree: true, attributeFilter: ['aria-pressed'] });
  root.replaceChildren(grid);
}
