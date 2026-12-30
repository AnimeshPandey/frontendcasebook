export function mount(root, title, text) {
  const section = document.createElement('div');
  section.innerHTML = '<h3></h3><p id="panel" style="display:none"></p>';
  const heading = section.querySelector('h3');
  const panel = section.querySelector('p');
  heading.textContent = title;
  panel.textContent = text;
  heading.addEventListener('click', () => {
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  });
  root.append(section);
}
