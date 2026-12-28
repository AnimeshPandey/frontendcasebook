import * as answer from './solution.js';

window.answer = answer;
answer.mount(document.getElementById('root'), async (q) => ['apple', 'apricot', 'banana'].filter((f) => f.startsWith(q)), 200);
