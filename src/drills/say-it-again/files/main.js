import * as answer from './solution.js';

window.answer = answer;
const { createAnnouncer } = answer;
createAnnouncer(document.getElementById('root'));
