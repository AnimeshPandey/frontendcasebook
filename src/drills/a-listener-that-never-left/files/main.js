import * as answer from './solution.js';

window.answer = answer;
const { watchWidth } = answer;
watchWidth((w) => { document.getElementById('root').textContent = `${w} px`; });
