import { get } from 'casebook/net';

const box = document.querySelector('#q');
const results = document.querySelector('#results');

box.addEventListener('input', async () => {
  const plants = await get(`/plants?q=${box.value}`);
  results.innerHTML = `<ul>${plants.map((p) => `<li>${p.name}</li>`).join('')}</ul>`;
});
