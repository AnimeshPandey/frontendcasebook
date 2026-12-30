import { get } from 'casebook/net';

const bar = document.querySelector('progress');
const message = document.querySelector('[role="status"]');
const EVERY = 1000;

let timer;
let asking = false;
let failures = 0;
let finished = false;

function later(ms) {
  clearTimeout(timer);
  if (!finished && !document.hidden) timer = setTimeout(ask, ms);
}

async function ask() {
  if (asking || finished) return;
  asking = true;
  try {
    const job = await get('/jobs/7');
    failures = 0;
    finished = job.done >= job.total;
    bar.value = job.done;
    message.textContent = finished ? 'All files exported.' : `${job.done} of ${job.total} files.`;
  } catch {
    failures += 1;
    message.textContent = 'The server is not answering. Trying again.';
  }
  asking = false;
  // Count from the reply, and double the wait for each failure in a row.
  later(Math.min(EVERY * 2 ** failures, 30_000));
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(timer);
  else ask();
});

later(EVERY);
