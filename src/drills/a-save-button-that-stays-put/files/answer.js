export function mount(root, save) {
  root.innerHTML = '<button type="button">Save</button><p role="status"></p>';
  const button = root.querySelector('button');
  const status = root.querySelector('p');
  let busy = false;
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    // aria-disabled says it is unavailable and leaves focus where it is.
    button.setAttribute('aria-disabled', 'true');
    status.textContent = 'Saving';
    try {
      await save();
      status.textContent = 'Saved';
    } catch {
      status.textContent = 'Not saved. Try again.';
    } finally {
      busy = false;
      button.removeAttribute('aria-disabled');
    }
  });
}
