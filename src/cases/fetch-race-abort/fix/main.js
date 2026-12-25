import { search } from './search.js';

const box = document.querySelector('input');
const list = document.querySelector('ul');
box.addEventListener('input', () => search(box.value, list));
