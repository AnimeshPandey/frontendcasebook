export function mount(root, onDelete) {
  root.innerHTML = `
    <button type="button" class="open">Delete account</button>
    <div class="dialog" hidden>
      <h2>Delete account?</h2>
      <button type="button" class="delete">Delete</button>
      <button type="button" class="cancel">Cancel</button>
    </div>`;
  const box = root.querySelector('.dialog');
  root.querySelector('.open').addEventListener('click', () => { box.hidden = false; });
  root.querySelector('.delete').addEventListener('click', onDelete);
  root.querySelector('.cancel').addEventListener('click', () => { box.hidden = true; });
}
