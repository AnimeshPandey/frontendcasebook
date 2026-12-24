import { start } from 'casebook/agent';

const log = document.querySelector('#log');
const form = document.querySelector('#ask');
const box = document.querySelector('#q');
const button = document.querySelector('#go');
const news = document.querySelector('#news');
const jump = document.querySelector('#jump');
let controller = null;
let answer = null;

function draw(text) {
  answer.append(text);
}

function add(text) {
  /* blocks */
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const question = box.value.trim();
  if (controller || !question) return;
  const heading = document.createElement('h2');
  heading.className = 'you';
  heading.textContent = question;
  answer = document.createElement('div');
  answer.className = 'answer';
  log.append(heading, answer);
  log.scrollTop = log.scrollHeight;
  jump.hidden = true;
  controller = new AbortController();
  const { signal } = controller;
  button.textContent = 'Stop';
  button.type = 'button';
  news.textContent = 'Answering';
  try {
    for await (const event of start({ text: question }, { signal })) {
      if (event.type === 'TEXT_MESSAGE_CONTENT' && !signal.aborted) add(event.delta);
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

jump.addEventListener('click', () => {
  jump.hidden = true;
  log.scrollTop = log.scrollHeight;
});

log.addEventListener('scroll', () => {
  if (log.scrollHeight - log.scrollTop - log.clientHeight < 40) jump.hidden = true;
});
