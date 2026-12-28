export function mount(root, people) {
  root.innerHTML = '<label>Search by name <input type="search"></label><p role="status"></p><table><thead><tr><th><button type="button">Name</button></th><th><button type="button">Age</button></th></tr></thead><tbody></tbody></table>';
  const input = root.querySelector('input');
  const status = root.querySelector('[role="status"]');
  const body = root.querySelector('tbody');
  const headers = [...root.querySelectorAll('th')];
  const columns = [['name', (a, b) => a.name.localeCompare(b.name)], ['age', (a, b) => a.age - b.age]];
  let sort = null;
  let direction = 1;
  const draw = () => {
    const query = input.value.trim().toLowerCase();
    const rows = people.filter((p) => p.name.toLowerCase().includes(query));
    if (sort !== null) rows.sort((a, b) => direction * columns[sort][1](a, b));
    body.replaceChildren(...rows.map((person) => {
      const tr = document.createElement('tr');
      for (const [key] of columns) tr.insertCell().textContent = person[key];
      return tr;
    }));
    status.textContent = `${rows.length} of ${people.length} people`;
  };
  headers.forEach((th, i) => th.querySelector('button').addEventListener('click', () => {
    direction = sort === i ? -direction : 1;
    sort = i;
    headers.forEach((other) => other.removeAttribute('aria-sort'));
    th.setAttribute('aria-sort', direction === 1 ? 'ascending' : 'descending');
    draw();
  }));
  input.addEventListener('input', draw);
  draw();
}
