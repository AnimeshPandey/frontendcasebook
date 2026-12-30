let count = 0;

export function mount(root, onDelete) {
  const id = `confirm-title-${++count}`;
  root.innerHTML = `
    <button type="button" class="open">Delete account</button>
    <dialog aria-labelledby="${id}">
      <h2 id="${id}">Delete account?</h2>
      <button type="button" class="delete">Delete</button>
      <button type="button" class="cancel" autofocus>Cancel</button>
    </dialog>`;
  const dialog = root.querySelector('dialog');
  // showModal keeps the rest of the page out of reach and closes on Escape.
  root.querySelector('.open').addEventListener('click', () => dialog.showModal());
  root.querySelector('.delete').addEventListener('click', () => {
    dialog.close();
    onDelete();
  });
  root.querySelector('.cancel').addEventListener('click', () => dialog.close());
}
