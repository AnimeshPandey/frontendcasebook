import * as answer from './solution.js';

window.answer = answer;
answer.mount(document.getElementById('root'), { limit: 3, duration: 2000 });
