// The reader's code runs in a worker, so a loop that never ends can be stopped.
const lab = document.querySelector('[data-lab]');
const code = lab.querySelector('textarea');
const run = lab.querySelector('[data-run]');
const reset = lab.querySelector('[data-reset]');
const summary = lab.querySelector('[data-summary]');
const list = lab.querySelector('[data-results]');
const start = code.defaultValue;
let worker;
let timer;

function finish(text, results = []) {
  clearTimeout(timer);
  worker?.terminate();
  run.disabled = false;
  summary.textContent = text;
  list.replaceChildren(...results.map(({ name, ok }) => {
    const li = document.createElement('li');
    li.className = ok ? 'is-ok' : '';
    li.textContent = `${name}: ${ok ? 'passes' : 'fails'}`;
    return li;
  }));
}

run.addEventListener('click', () => {
  finish('Running…');
  run.disabled = true;
  worker = new Worker(new URL('./lab-worker.mjs', import.meta.url), { type: 'module' });
  timer = setTimeout(() => finish('Stopped after 3 seconds. Is there a loop or a promise that never ends?'), 3000);
  worker.onmessage = ({ data }) => (data.error
    ? finish(data.error)
    : finish(`${data.results.filter((r) => r.ok).length} of ${data.results.length} checks pass.`, data.results));
  worker.onerror = (e) => finish(`The code stopped with an error: ${e.message}`);
  worker.postMessage({ name: lab.dataset.lab, code: code.value });
});
reset.addEventListener('click', () => { code.value = start; finish(''); });
run.hidden = false;
reset.hidden = false;
