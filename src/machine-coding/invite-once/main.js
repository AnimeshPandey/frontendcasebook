import { post } from 'casebook/net';

const form = document.querySelector('form');
const message = document.querySelector('[role="status"]');

// This works when every reply arrives. Run the tests to see what happens when one does not.
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = form.elements.email.value;
  await post('/invites', { email });
  message.textContent = `Invitation sent to ${email}.`;
  form.reset();
});
