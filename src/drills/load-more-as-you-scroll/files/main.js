import * as answer from './solution.js';

window.answer = answer;
answer.infinite({ list: document.querySelector('#root ul'), sentinel: document.querySelector('#root div'), status: document.querySelector('#root p'), loadPage: async (n) => (n < 4 ? Array.from({ length: 8 }, (_, i) => `Item ${(n - 1) * 8 + i + 1}`) : []) });
