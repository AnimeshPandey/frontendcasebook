export function mount(root, rows) {
  root.innerHTML = '<table><thead><tr><th>Name</th><th>Price</th></tr></thead><tbody></tbody></table>';
  const body = root.querySelector('tbody');
  const draw = (list) => {
    body.replaceChildren(...list.map((row) => {
      const tr = document.createElement('tr');
      for (const value of row) tr.insertCell().textContent = value;
      return tr;
    }));
  };
  root.querySelectorAll('th').forEach((th, column) => {
    th.addEventListener('click', () => {
      draw([...rows].sort((a, b) => String(a[column]).localeCompare(String(b[column]))));
    });
  });
  draw(rows);
}
