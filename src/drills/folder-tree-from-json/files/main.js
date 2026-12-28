import * as answer from './solution.js';

window.answer = answer;
answer.mount(document.getElementById('root'), [{ name: 'src', children: [{ name: 'main.js' }] }, { name: 'readme.md' }]);
