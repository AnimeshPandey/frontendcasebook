import { get, post } from 'casebook/net';

const button = document.querySelector('button');
const bar = document.querySelector('progress');
const message = document.querySelector('[role="status"]');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let running = false;

async function upload() {
  let failures = 0;
  let file;
  while (failures < 5) {
    try {
      // Ask where the server is, at the start and after anything goes wrong.
      file ??= await get('/uploads/7');
      bar.value = file.received;
      while (file.received < file.parts) {
        message.textContent = `${file.received} of ${file.parts} parts sent.`;
        const { received } = await post('/uploads/7/parts', { index: file.received });
        file.received = received;
        bar.value = received;
        failures = 0;
      }
      message.textContent = 'Uploaded.';
      return;
    } catch {
      failures += 1;
      file = undefined;
      message.textContent = 'The connection failed. Trying again.';
      await wait(500 * failures);
    }
  }
  message.textContent = 'The upload stopped. Press Upload to carry on.';
}

button.addEventListener('click', async () => {
  if (running) return;
  running = true;
  button.disabled = true;
  await upload();
  running = false;
  button.disabled = false;
});
