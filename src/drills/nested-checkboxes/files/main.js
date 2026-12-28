import * as answer from './solution.js';

window.answer = answer;
answer.mount(document.getElementById('root'), [{ label: 'Fruit', children: [{ label: 'Apple' }, { label: 'Lime' }] }]);
