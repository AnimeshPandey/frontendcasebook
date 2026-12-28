let boxes = 0;

export function mount(root, search, delay = 300) {
  const id = `suggest-${++boxes}`;
  root.innerHTML = `<label>Search <input role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}" autocomplete="off"></label><ul role="listbox" aria-label="Suggestions" id="${id}" hidden></ul>`;
  const input = root.querySelector('input');
  const list = root.querySelector('ul');
  let timer;
  let latest = 0;
  let active = -1;
  const select = (index) => {
    active = index;
    [...list.children].forEach((li, i) => {
      li.setAttribute('aria-selected', String(i === index));
      li.style.outline = i === index ? '2px solid' : '';
    });
    if (index < 0) input.removeAttribute('aria-activedescendant');
    else input.setAttribute('aria-activedescendant', list.children[index].id);
  };
  const show = (items) => {
    list.replaceChildren(...items.map((text, i) => Object.assign(document.createElement('li'), { id: `${id}-${i}`, textContent: text, role: 'option' })));
    list.hidden = items.length === 0;
    input.setAttribute('aria-expanded', String(items.length > 0));
    select(-1);
  };
  const close = () => {
    clearTimeout(timer);
    latest++;
    show([]);
  };
  const pick = (text) => {
    input.value = text;
    close();
  };
  // Keep focus in the input while an option is pressed, or blur would close the list first.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  list.addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option) pick(option.textContent);
  });
  input.addEventListener('blur', close);
  input.addEventListener('input', () => {
    close();
    const text = input.value.trim();
    if (!text) return;
    const mine = ++latest;
    timer = setTimeout(async () => {
      const items = await search(text).catch(() => []);
      if (mine === latest) show(items);
    }, delay);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') return close();
    const count = list.children.length;
    if (!count) return;
    if (event.key === 'ArrowDown') select((active + 1) % count);
    else if (event.key === 'ArrowUp') select(active <= 0 ? count - 1 : active - 1);
    else if (event.key === 'Enter' && active >= 0) {
      pick(list.children[active].textContent);
    } else return;
    event.preventDefault();
  });
}
