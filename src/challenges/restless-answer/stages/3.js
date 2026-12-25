import { start } from 'casebook/agent';
import { blocks, toElement } from './markdown.js';

const log = document.querySelector('#log');
const form = document.querySelector('#ask');
const box = document.querySelector('#q');
const button = document.querySelector('#go');
const news = document.querySelector('#news');
const jump = document.querySelector('#jump');
const LINK = /^\[[^\]]+\]\((?:[^()]|\([^()]*\))+\)/;
let controller = null;
let answer = null;
let text = '';
let drawn = 0;
let live = null;

function settled(block) {
  if (block.startsWith('```')) return block.replace(/\n`{1,2}$/, '');
  let end = block.length;
  if ((block.split('**').length - 1) % 2) end = block.lastIndexOf('**');
  if ((block.split('`').length - 1) % 2) end = Math.min(end, block.lastIndexOf('`'));
  const open = block.lastIndexOf('[');
  if (open >= 0 && !LINK.test(block.slice(open))) end = Math.min(end, open);
  return block.slice(0, end).replace(/(?<!\*)\*$|(^|\n)(`{1,2}|- ?)?$/, '');
}

function safe(element) {
  for (const link of element.querySelectorAll('a')) {
    if (link.protocol !== 'https:') link.replaceWith(link.textContent);
  }
  return element;
}

function draw(final) {
  const parts = blocks(text);
  const finished = final ? parts.length : parts.length - 1;
  for (; drawn < finished; drawn++) {
    const next = safe(toElement(parts[drawn]));
    if (live) live.replaceWith(next);
    else answer.append(next);
    live = null;
  }
  if (final) return;
  const shown = settled(parts.at(-1) ?? '');
  const next = shown ? safe(toElement(shown)) : null;
  if (live && next) live.replaceWith(next);
  else if (next) answer.append(next);
  else live?.remove();
  live = next;
}

function show(final) {
  const following = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  draw(final);
  if (following) log.scrollTop = log.scrollHeight;
  else jump.hidden = false;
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
  text = '';
  drawn = 0;
  live = null;
  controller = new AbortController();
  const { signal } = controller;
  button.textContent = 'Stop';
  button.type = 'button';
  news.textContent = 'Answering';
  try {
    for await (const event of start({ text: question }, { signal })) {
      if (event.type !== 'TEXT_MESSAGE_CONTENT' || signal.aborted) continue;
      text += event.delta;
      show(false);
    }
    show(true);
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
