export function mount(root, rows) {
  root.innerHTML = `<table><thead><tr>
    <th><button type="button">Name</button></th><th><button type="button">Price</button></th>
  </tr></thead><tbody></tbody></table>`;
  const body = root.querySelector('tbody');
  const headers = [...root.querySelectorAll('th')];
  const draw = (list) => {
    body.replaceChildren(...list.map((row) => {
      const tr = document.createElement('tr');
      for (const value of row) tr.insertCell().textContent = value;
      return tr;
    }));
  };
  headers.forEach((th, column) => {
    th.querySelector('button').addEventListener('click', () => {
      const down = th.getAttribute('aria-sort') === 'ascending';
      // Only the sorted column carries aria-sort.
      headers.forEach((other) => other.removeAttribute('aria-sort'));
      th.setAttribute('aria-sort', down ? 'descending' : 'ascending');
      const list = [...rows].sort((a, b) => (typeof a[column] === 'number' ? a[column] - b[column] : a[column].localeCompare(b[column])));
      draw(down ? list.reverse() : list);
    });
  });
  draw(rows);
}
