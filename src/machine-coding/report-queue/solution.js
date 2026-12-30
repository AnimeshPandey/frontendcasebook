import { get } from 'casebook/net';

const button = document.querySelector('button');
const message = document.querySelector('[role="status"]');
const row = (id) => document.querySelector(`li[data-id="${id}"]`);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchOne(id) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const { name } = await get('/reports/' + id);
      row(id).textContent = name;
      return true;
    } catch {
      if (attempt === 3) {
        row(id).textContent = `Report ${id}: failed after 3 tries`;
        return false;
      }
      await wait(200 * attempt);
    }
  }
}

let running = false;

button.addEventListener('click', async () => {
  if (running) return;
  running = true;
  button.disabled = true;
  message.textContent = 'Fetching.';
  const ids = [1, 2, 3, 4, 5, 6, 7, 8];
  let failed = 0;
  // Three workers share one list. Each takes the next id the moment it is free.
  const worker = async () => {
    while (ids.length) if (!(await fetchOne(ids.shift()))) failed += 1;
  };
  await Promise.all([worker(), worker(), worker()]);
  message.textContent = failed ? `Done. ${failed} failed.` : 'All reports fetched.';
});
