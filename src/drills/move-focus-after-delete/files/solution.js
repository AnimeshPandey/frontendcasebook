export function mount(root, names) {
  root.innerHTML = '<h2>Files</h2><ul></ul><p></p>';
  const list = root.querySelector('ul');
  for (const name of names) {
    const row = list.appendChild(document.createElement('li'));
    const button = row.appendChild(document.createElement('button'));
    button.textContent = `Delete ${name}`;
    button.addEventListener('click', () => row.remove());
  }
}
