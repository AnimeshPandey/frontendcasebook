import { start, reconnect } from 'casebook/agent';
import { blocks, toElement } from './markdown.js';

const log = document.querySelector('#log');
const form = document.querySelector('#ask');
const box = document.querySelector('#q');
const button = document.querySelector('#go');
const news = document.querySelector('#news');
const jump = document.querySelector('#jump');
const LINK = /^\[[^\]]+\]\((?:[^()]|\([^()]*\))+\)/;
const LABELS = {
  stopped: 'You stopped this answer',
  cut: 'This answer was cut short',
  lost: 'The line dropped, so this answer is not finished',
  failed: 'Something went wrong, so this answer is not finished',
};
const NEWS = {
  finished: 'Answer ready',
  stopped: 'Answer stopped',
  cut: 'Answer cut short',
  lost: 'The line is down. The answer so far is kept.',
  failed: 'The answer failed.',
};

let controller = null;
let question = '';
let answer = null;
let note = null;
let text = '';
let drawn = 0;
let live = null;
let runId = null;
let last = 0;
let tries = 0;
let ending = null;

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
    const element = safe(toElement(parts[drawn]));
    if (live) live.replaceWith(element);
    else answer.append(element);
    live = null;
  }
  if (final) return;
  const shown = settled(parts.at(-1) ?? '');
  const element = shown ? safe(toElement(shown)) : null;
  if (live && element) live.replaceWith(element);
  else if (element) answer.append(element);
  else live?.remove();
  live = element;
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
  if (event.type === 'RUN_FINISHED') ending = event.metadata?.finishReason === 'length' ? 'cut' : 'finished';
  if (event.type === 'RUN_ERROR') ending = 'failed';
}

async function read(events) {
  for await (const event of events) {
    if (event.seq <= last) continue;
    last = event.seq;
    tries = 0;
    handle(event);
  }
}

const wait = (ms, signal) => new Promise((done, fail) => {
  const timer = setTimeout(done, ms);
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    fail(signal.reason);
  }, { once: true });
});

function action(name, run) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = name;
  element.addEventListener('click', () => {
    if (controller) return;
    element.remove();
    button.focus();
    run();
  });
  return element;
}

function finish(how) {
  ending = how;
  if (how === 'finished') show(true);
  note.textContent = LABELS[how] ?? '';
  note.hidden = !LABELS[how];
  if (how === 'cut') note.append(' ', action('Continue', () => ask({ text: question, continue: true })));
  if (how === 'lost') note.append(' ', action('Try again', again));
  news.textContent = NEWS[how];
  controller = null;
  button.textContent = 'Ask';
  button.type = 'submit';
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
      return finish(ending ?? 'lost');
    } catch (error) {
      if (error.name === 'AbortError') return finish('stopped');
      if (error.name !== 'ConnectionLost') {
        finish('failed');
        throw error;
      }
      if (tries === 3) return finish('lost');
      news.textContent = 'Reconnecting…';
      try {
        await wait(1000 * 2 ** tries, signal);
      } catch {
        return finish('stopped');
      }
      tries += 1;
      events = reconnect({ runId, after: last }, { signal });
    }
  }
}

function again() {
  note.hidden = true;
  ending = null;
  tries = 0;
  news.textContent = 'Reconnecting…';
  listen((signal) => reconnect({ runId, after: last }, { signal }));
}

function ask(input) {
  for (const old of log.querySelectorAll('.ending button')) old.remove();
  question = input.text;
  text = '';
  drawn = 0;
  live = null;
  runId = null;
  last = 0;
  tries = 0;
  ending = null;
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
  news.textContent = 'Answering';
  listen((signal) => start(input, { signal }));
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const typed = box.value.trim();
  if (controller || !typed) return;
  ask({ text: typed });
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
