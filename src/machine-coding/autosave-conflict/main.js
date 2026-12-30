import { post } from 'casebook/net';

const box = document.querySelector('textarea');
const message = document.querySelector('[role="status"]');

// This works for one quick typist and nobody else. Run the tests to see the rest.
let version = 1;
box.addEventListener('input', async () => {
  message.textContent = 'Saved';
  const reply = await post('/note', { text: box.value, version });
  version = reply.version;
});
