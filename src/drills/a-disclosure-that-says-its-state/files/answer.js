let count = 0;

export function mount(root, title, text) {
  const id = `panel-${++count}`; // two sections on one page must not share an id
  const section = document.createElement('div');
  section.innerHTML = '<h3><button type="button" aria-expanded="false"></button></h3><p hidden></p>';
  const button = section.querySelector('button');
  const panel = section.querySelector('p');
  button.textContent = title;
  button.setAttribute('aria-controls', id);
  panel.id = id;
  panel.textContent = text;
  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  });
  root.append(section);
}
