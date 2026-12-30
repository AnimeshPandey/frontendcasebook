import { post } from 'casebook/net';

const form = document.querySelector('form');
const button = form.querySelector('button');
const message = document.querySelector('[role="status"]');

const keys = new Map(); // A key for each address the server has not yet answered for.
let sending = false;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return;
  const email = form.elements.email.value;
  // The same address again is the same invitation, so it keeps its key, whatever was sent in between.
  if (!keys.has(email)) keys.set(email, crypto.randomUUID());
  sending = true;
  button.disabled = true;
  message.textContent = 'Sending.';
  try {
    await post('/invites', { email }, { key: keys.get(email) });
    message.textContent = `Invitation sent to ${email}.`;
    keys.delete(email);
    form.reset();
  } catch {
    message.textContent = 'No answer from the server. Send again: it will not invite them twice.';
  } finally {
    sending = false;
    button.disabled = false;
  }
});
