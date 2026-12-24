import { get } from 'casebook/net';

const box = document.querySelector('#q');
const results = document.querySelector('#results');

results.innerHTML = '<ul id="plants" hidden></ul><p id="status" role="status"></p>';
const list = results.querySelector('#plants');
const status = results.querySelector('#status');

let latest = 0;
let timer;
let slow;

const path = (text) => `/plants?q=${encodeURIComponent(text)}`;
const ask = (text) => get(path(text));

function open(yes) {
  list.hidden = !yes;
}

function show(found, text) {
  clearTimeout(slow);
  list.removeAttribute('aria-busy');
  list.replaceChildren(...found.map((plant) => {
    const item = document.createElement('li');
    item.textContent = plant.name;
    return item;
  }));
  open(found.length > 0);
  if (!text) status.textContent = '';
  else if (found.length) status.textContent = `${found.length} plant${found.length === 1 ? '' : 's'}`;
  else status.textContent = `No plants match "${text}".`;
}

function failed(text) {
  clearTimeout(slow);
  list.removeAttribute('aria-busy');
  const again = document.createElement('button');
  again.type = 'button';
  again.textContent = 'Try again';
  again.addEventListener('click', () => {
    box.focus();
    search(text, 0);
  });
  status.replaceChildren(`Could not search for "${text}". `, again);
}

function search(text, wait = 200) {
  const mine = ++latest;
  clearTimeout(timer);
  clearTimeout(slow);
  if (!text) return show([], text);
  timer = setTimeout(async () => {
    slow = setTimeout(() => {
      status.textContent = 'Looking…';
      list.setAttribute('aria-busy', 'true');
    }, 300);
    try {
      const found = await ask(text);
      if (mine === latest) show(found, text);
    } catch (error) {
      if (mine === latest && error.name !== 'AbortError') failed(text);
    }
  }, wait);
}

box.addEventListener('input', () => search(box.value.trim().toLowerCase()));
