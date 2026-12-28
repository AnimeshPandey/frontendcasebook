export function mount(root) {
  root.innerHTML = '<form><label>New task <input></label> <button>Add</button></form><ul></ul>';
  const [form, list] = root.children;
  const input = form.querySelector('input');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const li = list.appendChild(document.createElement('li'));
    const label = li.appendChild(document.createElement('label'));
    label.append(Object.assign(document.createElement('input'), { type: 'checkbox' }), ` ${text}`);
    const remove = li.appendChild(document.createElement('button'));
    remove.type = 'button';
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete ${text}`);
    input.value = '';
  });
  list.addEventListener('click', (event) => {
    const li = event.target.closest('button')?.closest('li');
    if (!li) return;
    const neighbour = li.nextElementSibling ?? li.previousElementSibling;
    li.remove();
    (neighbour?.querySelector('button') ?? input).focus();
  });
}
