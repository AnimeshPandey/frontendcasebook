import * as answer from './solution.js';

window.answer = answer;
answer.mount(document.getElementById('root'), [{ name: 'Ada', age: 36 }, { name: 'Grace', age: 45 }]);
