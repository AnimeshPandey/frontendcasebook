// Each run gets a new worker, so nothing one query changes in SQLite can affect the next.
const TIME_MS = 3000;

function start() {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    const fail = (message) => { worker.terminate(); reject(new Error(message)); };
    worker.onerror = () => fail('SQLite could not be loaded. Check the connection and try again.');
    worker.onmessage = ({ data }) => (data.ready ? resolve(worker) : fail(data.failed));
  });
}

let queue = Promise.resolve();
export function ask(message) {
  const turn = queue.then(async () => {
    const worker = await start();
    return new Promise((resolve, reject) => {
      const end = (settle, value) => { clearTimeout(timer); worker.terminate(); settle(value); };
      const timer = setTimeout(() => end(reject, new Error(`Still running after ${TIME_MS} ms, so it was stopped.`)), TIME_MS);
      worker.onmessage = ({ data }) => (data.error ? end(reject, new Error(data.error)) : end(resolve, data.result));
      worker.postMessage(message);
    });
  });
  queue = turn.catch(() => {});
  return turn;
}
