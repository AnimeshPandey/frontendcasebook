import { get } from 'casebook/net';

const answer = document.querySelector('#answer');
const message = document.querySelector('[role="status"]');

// This works while the connection holds. Run the tests to see what happens when it does not.
document.querySelector('#ask').addEventListener('click', async () => {
  let from = 0;
  let done = false;
  while (!done) {
    const piece = await get(`/reply?from=${from}`);
    answer.innerHTML += piece.text;
    from = piece.next;
    done = piece.done;
  }
});
