export function show(name, preview) {
  const bold = document.createElement('strong');
  bold.textContent = name;
  const role = document.createElement('span');
  role.textContent = 'member';
  preview.replaceChildren(bold, ' ', role);
}
