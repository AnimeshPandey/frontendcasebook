import { start } from 'casebook/agent';

const log = document.querySelector('#log');
const form = document.querySelector('#ask');
const box = document.querySelector('#q');
const button = document.querySelector('#go');
const news = document.querySelector('#news');
let controller = null;

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const question = box.value.trim();
  if (controller || !question) return;
  const heading = document.createElement('h2');
  heading.className = 'you';
  heading.textContent = question;
  const answer = document.createElement('div');
  answer.className = 'answer';
  log.append(heading, answer);
  log.scrollTop = log.scrollHeight;
  controller = new AbortController();
  const { signal } = controller;
  button.textContent = 'Stop';
  button.type = 'button';
  news.textContent = 'Answering';
  try {
    for await (const event of start({ text: question }, { signal })) {
      if (event.type !== 'TEXT_MESSAGE_CONTENT' || signal.aborted) continue;
      answer.append(event.delta);
      log.scrollTop = log.scrollHeight;
    }
    news.textContent = 'Answer ready';
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
    news.textContent = 'Answer stopped';
  } finally {
    controller = null;
    button.textContent = 'Ask';
    button.type = 'submit';
  }
});

button.addEventListener('click', (e) => {
  if (!controller) return;
  e.preventDefault();
  controller.abort();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') controller?.abort();
});
