import * as answer from './solution.js';

window.answer = answer;
const { mount } = answer;
mount(document.getElementById('root'), 'Shipping', 'Orders leave within two days.');
mount(document.getElementById('root'), 'Returns', 'Send it back within thirty days.');
