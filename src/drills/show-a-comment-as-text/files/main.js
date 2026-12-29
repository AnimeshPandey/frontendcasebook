import * as answer from './solution.js';

window.answer = answer;
const { render } = answer;
render(document.getElementById('root'), { author: 'Ana', text: 'Is <em>this</em> safe?', website: 'https://ana.example/' });
