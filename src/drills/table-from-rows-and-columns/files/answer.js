export function mount(root, rows, columns, zigzag = false) {
  const table = document.createElement('table');
  table.createCaption().textContent = `${rows} x ${columns} table`;
  const body = table.createTBody();
  for (let r = 0; r < rows; r++) {
    const row = body.insertRow();
    for (let c = 0; c < columns; c++) {
      const column = zigzag && r % 2 ? columns - 1 - c : c;
      row.insertCell().textContent = r * columns + column + 1;
    }
  }
  root.replaceChildren(table);
}
