import * as answer from './solution.js';

window.answer = answer;
answer.mount(document.getElementById('root'), [{ author: 'Ada', text: 'Ship it?', replies: [] }]);
