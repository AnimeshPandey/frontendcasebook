import * as answer from './solution.js';

window.answer = answer;
answer.toggle(document.getElementById('root'), ({ on, flip }) => Object.assign(document.createElement('button'), { id: 'power', textContent: on ? 'On' : 'Off', onclick: flip }));
