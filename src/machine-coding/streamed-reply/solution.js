import { get } from 'casebook/net';

const answer = document.querySelector('#answer');
const message = document.querySelector('[role="status"]');

let current = null; // The controller of the answer being written.

document.querySelector('#stop').addEventListener('click', () => {
  if (!current) return;
  current.abort();
  current = null;
  message.textContent = 'Stopped.';
});

document.querySelector('#ask').addEventListener('click', async () => {
  if (current) return;
  const mine = (current = new AbortController());
  answer.textContent = '';
  message.textContent = 'Writing.';
  let from = 0;
  let failures = 0;
  while (!mine.signal.aborted) {
    try {
      const piece = await get(`/reply?from=${from}`, { signal: mine.signal });
      // append takes text, so tags in it stay visible and do nothing.
      answer.append(piece.text);
      from = piece.next;
      failures = 0;
      if (piece.done) {
        message.textContent = 'Done.';
        break;
      }
    } catch {
      if (mine.signal.aborted) return;
      failures += 1;
      if (failures > 3) {
        message.textContent = 'The connection dropped and did not come back.';
        break;
      }
      message.textContent = 'Reconnecting.';
      await new Promise((resolve) => setTimeout(resolve, 500 * failures));
    }
  }
  if (current === mine) current = null;
});
