import * as answer from './solution.js';

window.answer = answer;
const { mount } = answer;
mount(document.getElementById('root'), [['Mug', 9], ['Lamp', 100], ['Desk', 10]]);
