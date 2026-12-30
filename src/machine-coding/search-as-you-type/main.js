import { get } from 'casebook/net';

const box = document.querySelector('input');
const list = document.querySelector('ul');

// This looks right on a fast network. Run the tests to see what happens on this one.
box.addEventListener('input', async () => {
  const { people } = await get('/people?q=' + encodeURIComponent(box.value));
  list.replaceChildren(...people.map((name) => Object.assign(document.createElement('li'), { textContent: name })));
});
