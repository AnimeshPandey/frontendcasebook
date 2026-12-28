export function mount(root, entries) {
  const render = (list) => {
    const ul = document.createElement('ul');
    const sorted = [...list].sort((a, b) => Boolean(b.children) - Boolean(a.children) || a.name.localeCompare(b.name));
    for (const { name, children } of sorted) {
      const li = ul.appendChild(document.createElement('li'));
      if (!children) {
        li.textContent = name;
        continue;
      }
      const toggle = li.appendChild(document.createElement('button'));
      toggle.type = 'button';
      const caret = document.createElement('span');
      caret.setAttribute('aria-hidden', 'true');
      caret.textContent = '\u25B8 ';
      toggle.append(caret, name);
      toggle.setAttribute('aria-expanded', 'false');
      const inner = li.appendChild(render(children));
      inner.hidden = true;
      toggle.addEventListener('click', () => {
        inner.hidden = !inner.hidden;
        toggle.setAttribute('aria-expanded', String(!inner.hidden));
        caret.textContent = inner.hidden ? '\u25B8 ' : '\u25BE ';
      });
    }
    return ul;
  };
  root.replaceChildren(render(entries));
}
