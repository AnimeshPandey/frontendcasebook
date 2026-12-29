import * as answer from './solution.js';

window.answer = answer;
const { mount } = answer;
mount(document.getElementById('root'), ['report.pdf', 'notes.txt', 'photo.jpg']);
