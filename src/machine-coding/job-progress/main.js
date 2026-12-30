import { get } from 'casebook/net';

const bar = document.querySelector('progress');
const message = document.querySelector('[role="status"]');

// This works while the server is quick. Run the tests to see what happens when it is not.
setInterval(async () => {
  const job = await get('/jobs/7');
  bar.value = job.done;
  message.textContent = `${job.done} of ${job.total} files.`;
}, 1000);
