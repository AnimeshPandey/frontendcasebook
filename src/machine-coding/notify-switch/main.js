import { post } from 'casebook/net';

const button = document.querySelector('[role="switch"]');
const message = document.querySelector('[role="status"]');

// This works when the server is quick and never fails. Run the tests to see when it is not.
button.addEventListener('click', async () => {
  const on = button.getAttribute('aria-checked') !== 'true';
  await post('/notify', { on });
  button.setAttribute('aria-checked', String(on));
});
