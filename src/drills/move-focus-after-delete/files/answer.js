export function mount(root, names) {
  root.innerHTML = '<h2 tabindex="-1">Files</h2><ul></ul><p role="status"></p>';
  const list = root.querySelector('ul');
  for (const name of names) {
    const row = list.appendChild(document.createElement('li'));
    const button = row.appendChild(document.createElement('button'));
    button.textContent = `Delete ${name}`;
    button.addEventListener('click', () => {
      // Read the neighbours before the row leaves the page.
      const neighbour = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      root.querySelector('[role=status]').textContent = `${name} deleted`;
      (neighbour?.querySelector('button') ?? root.querySelector('h2')).focus();
    });
  }
}
