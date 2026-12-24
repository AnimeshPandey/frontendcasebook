import { start, reconnect } from 'casebook/agent';
import { blocks, toElement } from './markdown.js';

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

const wait = (ms, signal) => new Promise((done, fail) => {
  const stop = () => {
    clearTimeout(timer);
    fail(signal.reason);
  };
  const timer = setTimeout(() => {
    signal.removeEventListener('abort', stop);
    done();
  }, ms);
  signal.addEventListener('abort', stop, { once: true });
});

function createReader({ onText, onEnd, onRetry }) {
  let runId = null;
  let last = 0;
  let tries = 0;
  let ending = null;
  let controller = null;

  function handle(event) {
    if (event.type === 'RUN_STARTED') runId = event.runId;
    if (event.type === 'TEXT_MESSAGE_CONTENT') onText(event.delta);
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

  async function follow(open) {
    controller = new AbortController();
    const { signal } = controller;
    let events = open(signal);
    for (;;) {
      try {
        await read(events);
        return ending ?? 'lost';
      } catch (error) {
        if (signal.aborted) return 'stopped';
        if (error.name !== 'ConnectionLost') throw error;
        if (tries === 3) return 'lost';
        onRetry();
        try {
          await wait(1000 * 2 ** tries, signal);
        } catch {
          return 'stopped';
        }
        tries += 1;
        events = reconnect({ runId, after: last }, { signal });
      }
    }
  }

  const run = (open) => follow(open).finally(() => { controller = null; }).then(onEnd, (error) => {
    onEnd('failed');
    throw error;
  });

  return {
    start: (input) => run((signal) => start(input, { signal })),
    again() {
      tries = 0;
      ending = null;
      return run((signal) => reconnect({ runId, after: last }, { signal }));
    },
    stop: () => controller?.abort(),
    get busy() { return controller !== null; },
  };
}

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
    if (link.protocol === 'https:') link.rel = 'noreferrer';
    else link.replaceWith(link.textContent);
  }
  return element;
}

function createAnswer(element, around) {
  let text = '';
  let pending = '';
  let frame = 0;
  let drawn = 0;
  let live = null;
  let liveText = '';

  function draw(final) {
    const parts = blocks(text);
    const finished = final ? parts.length : parts.length - 1;
    for (; drawn < finished; drawn++) {
      if (live && liveText === parts[drawn]) {
        live = null;
        continue;
      }
      const next = safe(toElement(parts[drawn]));
      if (live) live.replaceWith(next);
      else element.append(next);
      live = null;
    }
    if (final) return;
    liveText = settled(parts.at(-1) ?? '');
    const next = liveText ? safe(toElement(liveText)) : null;
    if (live && next) live.replaceWith(next);
    else if (next) element.append(next);
    else live?.remove();
    live = next;
  }

  function take() {
    cancelAnimationFrame(frame);
    frame = 0;
    text += pending;
    pending = '';
  }

  return {
    add(delta) {
      pending += delta;
      frame ||= requestAnimationFrame(() => {
        take();
        around(() => draw(false));
      });
    },
    flush() {
      if (!pending) return;
      take();
      around(() => draw(false));
    },
    end() {
      take();
      around(() => draw(true));
    },
    drop() {
      cancelAnimationFrame(frame);
      frame = 0;
      pending = '';
    },
  };
}

const log = document.querySelector('#log');
const form = document.querySelector('#ask');
const box = document.querySelector('#q');
const button = document.querySelector('#go');
const news = document.querySelector('#news');
const jump = document.querySelector('#jump');
const below = () => log.scrollHeight - log.scrollTop - log.clientHeight;
let current = null;
let stuck = true;

function keepReading(change) {
  const following = below() < 40;
  change();
  if (following) log.scrollTop = log.scrollHeight;
  else jump.hidden = false;
  stuck = following;
}

function action(name, run) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = name;
  element.addEventListener('click', () => {
    if (current?.reader.busy) return;
    element.remove();
    button.focus();
    run();
  });
  return element;
}

function createTurn(input) {
  const heading = document.createElement('h2');
  heading.className = 'you';
  heading.textContent = input.text;
  const body = document.createElement('div');
  body.className = 'answer';
  const note = document.createElement('p');
  note.className = 'ending';
  note.hidden = true;
  log.append(heading, body, note);

  const answer = createAnswer(body, keepReading);
  const turn = { ending: null, reader: null };

  function label() {
    note.textContent = LABELS[turn.ending] ?? '';
    note.hidden = !LABELS[turn.ending];
    if (turn.ending === 'cut') note.append(' ', action('Continue', () => ask({ text: input.text, continue: true })));
    if (turn.ending === 'lost') note.append(' ', action('Try again', retry));
  }

  function end(how) {
    turn.ending = how;
    if (how === 'stopped') answer.drop();
    else if (how === 'finished') answer.end();
    else answer.flush();
    label();
    news.textContent = NEWS[how];
    button.textContent = 'Ask';
    button.type = 'submit';
  }

  function retry() {
    turn.ending = null;
    label();
    news.textContent = 'Reconnecting…';
    button.textContent = 'Stop';
    button.type = 'button';
    turn.reader.again();
  }

  turn.reader = createReader({
    onText: answer.add,
    onRetry: () => { news.textContent = 'Reconnecting…'; },
    onEnd: end,
  });
  return turn;
}

function ask(input) {
  for (const old of log.querySelectorAll('.ending button')) old.remove();
  current = createTurn(input);
  log.scrollTop = log.scrollHeight;
  jump.hidden = true;
  stuck = true;
  button.textContent = 'Stop';
  button.type = 'button';
  news.textContent = 'Answering';
  current.reader.start(input);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const typed = box.value.trim();
  if (current?.reader.busy || !typed) return;
  ask({ text: typed });
});

button.addEventListener('click', (e) => {
  if (!current?.reader.busy) return;
  e.preventDefault();
  current.reader.stop();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') current?.reader.stop();
});

jump.addEventListener('click', () => {
  jump.hidden = true;
  log.scrollTop = log.scrollHeight;
  stuck = true;
});

log.addEventListener('scroll', () => {
  stuck = below() < 40;
  if (stuck) jump.hidden = true;
});

new ResizeObserver(() => {
  if (stuck) log.scrollTop = log.scrollHeight;
}).observe(log);
