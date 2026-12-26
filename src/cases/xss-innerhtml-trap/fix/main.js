import { show } from './name.js';

const box = document.querySelector('input');
const preview = document.querySelector('output');
box.addEventListener('input', () => show(box.value, preview));
