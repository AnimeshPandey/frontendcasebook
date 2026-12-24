import { start } from 'casebook/agent';

const log = document.querySelector('#log');
const form = document.querySelector('#ask');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const answer = document.createElement('div');
  answer.className = 'answer';
  log.append(answer);
  for await (const event of start({ text: form.q.value })) {
    if (event.type === 'TEXT_MESSAGE_CONTENT') {
      answer.innerHTML += event.delta;
      log.scrollTop = log.scrollHeight;
    }
  }
});
