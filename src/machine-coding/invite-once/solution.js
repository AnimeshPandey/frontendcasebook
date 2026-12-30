import { post } from 'casebook/net';

const form = document.querySelector('form');
const button = form.querySelector('button');
const message = document.querySelector('[role="status"]');

let pending = null; // The invitation not yet known to have arrived, with its key.
let sending = false;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return;
  const email = form.elements.email.value;
  // The same address again is the same invitation, so it keeps its key.
  if (pending?.email !== email) pending = { email, key: `${Date.now()}-${Math.random()}` };
  sending = true;
  button.disabled = true;
  message.textContent = 'Sending.';
  try {
    await post('/invites', { email }, { key: pending.key });
    message.textContent = `Invitation sent to ${email}.`;
    pending = null;
    form.reset();
  } catch {
    message.textContent = 'No answer from the server. Send again: it will not invite them twice.';
  } finally {
    sending = false;
    button.disabled = false;
  }
});
