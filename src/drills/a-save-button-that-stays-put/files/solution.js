export function mount(root, save) {
  root.innerHTML = '<button type="button">Save</button>';
  const button = root.querySelector('button');
  button.addEventListener('click', async () => {
    button.disabled = true;
    await save();
    button.disabled = false;
  });
}
