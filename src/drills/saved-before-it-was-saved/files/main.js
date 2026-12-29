import * as answer from './solution.js';

window.answer = answer;
const { saveAll } = answer;
saveAll([1, 2, 3], async (n) => n * 10).then((r) => { document.getElementById('root').textContent = `saveAll resolved with ${r.length} results`; });
