import { get } from 'casebook/net';

const box = document.querySelector('#q');
const results = document.querySelector('#results');
let latest = 0;
let timer;

function show(plants) {
  const list = document.createElement('ul');
  for (const plant of plants) {
    const item = document.createElement('li');
    item.textContent = plant.name;
    list.append(item);
  }
  results.replaceChildren(...(plants.length ? [list] : []));
}

function search(text) {
  /* blocks */
}

box.addEventListener('input', () => search(box.value.trim().toLowerCase()));
