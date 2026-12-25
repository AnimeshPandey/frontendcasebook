import { start, reconnect } from 'casebook/agent';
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
let note = null;
let text = '';
let drawn = 0;
let live = null;
let runId = null;
let last = 0;
let tries = 0;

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

function handle(event) {
  if (event.type === 'RUN_STARTED') runId = event.runId;
  if (event.type === 'TEXT_MESSAGE_CONTENT') {
    text += event.delta;
    show(false);
  }
  if (event.type === 'TEXT_MESSAGE_END') show(true);
}

async function read(events) {
  /* blocks */
}

const wait = (ms, signal) => new Promise((done, fail) => {
  const timer = setTimeout(done, ms);
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    fail(signal.reason);
  }, { once: true });
});

function done(message) {
  news.textContent = message;
  controller = null;
  button.textContent = 'Ask';
  button.type = 'submit';
}

function again() {
  note.hidden = true;
  note.replaceChildren();
  tries = 0;
  listen((signal) => reconnect({ runId, after: last }, { signal }));
}

function offline() {
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Try again';
  retry.addEventListener('click', () => {
    if (controller) return;
    button.focus();
    again();
  });
  note.replaceChildren('The line dropped, so this answer is not finished. ', retry);
  note.hidden = false;
  done('The line is down. The answer so far is kept.');
}

async function listen(open) {
  controller = new AbortController();
  const { signal } = controller;
  button.textContent = 'Stop';
  button.type = 'button';
  let events = open(signal);
  for (;;) {
    try {
      await read(events);
      return done('Answer ready');
    } catch (error) {
      if (error.name === 'AbortError') return done('Answer stopped');
      if (error.name !== 'ConnectionLost') {
        done('The answer failed.');
        throw error;
      }
      if (tries === 3) return offline();
      news.textContent = 'Reconnecting…';
      try {
        await wait(1000 * 2 ** tries, signal);
      } catch {
        return done('Answer stopped');
      }
      tries += 1;
      events = reconnect({ runId, after: last }, { signal });
    }
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const question = box.value.trim();
  if (controller || !question) return;
  for (const old of log.querySelectorAll('.ending button')) old.remove();
  const heading = document.createElement('h2');
  heading.className = 'you';
  heading.textContent = question;
  answer = document.createElement('div');
  answer.className = 'answer';
  note = document.createElement('p');
  note.className = 'ending';
  note.hidden = true;
  log.append(heading, answer, note);
  log.scrollTop = log.scrollHeight;
  jump.hidden = true;
  text = '';
  drawn = 0;
  live = null;
  runId = null;
  last = 0;
  tries = 0;
  news.textContent = 'Answering';
  listen((signal) => start({ text: question }, { signal }));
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
