import { post } from 'casebook/net';

const button = document.querySelector('button');
const bar = document.querySelector('progress');
const message = document.querySelector('[role="status"]');

// This sends all six parts and hopes. Run the tests to see what the server thinks of it.
button.addEventListener('click', async () => {
  for (let index = 0; index < 6; index += 1) {
    await post('/uploads/7/parts', { index });
    bar.value = index + 1;
  }
  message.textContent = 'Uploaded.';
});
