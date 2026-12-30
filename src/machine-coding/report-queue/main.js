import { get } from 'casebook/net';

const button = document.querySelector('button');
const row = (id) => document.querySelector(`li[data-id="${id}"]`);

// All eight at once. Run the tests to see why the server objects.
button.addEventListener('click', () => {
  for (let id = 1; id <= 8; id += 1) {
    get('/reports/' + id).then(({ name }) => { row(id).textContent = name; });
  }
});
