import * as answer from './solution.js';

window.answer = answer;
const { mount } = answer;
mount(document.getElementById('root'), () => new Promise((done) => setTimeout(done, 1500)));
