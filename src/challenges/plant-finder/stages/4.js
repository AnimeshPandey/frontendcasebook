import { get } from 'casebook/net';

const box = document.querySelector('#q');
const results = document.querySelector('#results');
const picked = document.querySelector('#picked');

box.setAttribute('role', 'combobox');
box.setAttribute('aria-controls', 'plants');
box.setAttribute('aria-autocomplete', 'list');
box.setAttribute('aria-expanded', 'false');
results.innerHTML = '<ul id="plants" role="listbox" aria-label="Plants" hidden></ul><p id="status" role="status"></p>';
const list = results.querySelector('#plants');
const status = results.querySelector('#status');

const answers = new Map();
let current;
let latest = 0;
let timer;
let slow;
let plants = [];
let active = -1;

const path = (text) => `/plants?q=${encodeURIComponent(text)}`;

async function ask(text) {
  /* blocks */
}

function highlight(i) {
  active = i;
  [...list.children].forEach((option, n) => option.setAttribute('aria-selected', String(n === i)));
  if (i === -1) box.removeAttribute('aria-activedescendant');
  else box.setAttribute('aria-activedescendant', list.children[i].id);
}

function open(yes) {
  list.hidden = !yes;
  box.setAttribute('aria-expanded', String(yes));
  if (!yes) highlight(-1);
}

function show(found, text) {
  clearTimeout(slow);
  plants = found;
  list.removeAttribute('aria-busy');
  list.replaceChildren(...found.map((plant) => {
    const option = document.createElement('li');
    option.id = `plant-${plant.id}`;
    option.setAttribute('role', 'option');
    option.textContent = plant.name;
    return option;
  }));
  highlight(-1);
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
  const run = async () => {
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
  };
  // An answer already in hand needs no pause.
  if (answers.has(text)) return run();
  timer = setTimeout(run, wait);
}

function pick(plant) {
  latest += 1;
  clearTimeout(timer);
  clearTimeout(slow);
  box.value = plant.name;
  open(false);
  status.textContent = '';
  picked.textContent = `${plant.name}: £${(plant.price / 100).toFixed(2)}`;
}

box.addEventListener('input', () => {
  picked.textContent = '';
  search(box.value.trim().toLowerCase());
});

box.addEventListener('keydown', (event) => {
  const count = list.children.length;
  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && count) {
    event.preventDefault();
    open(true);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    highlight(active === -1 ? (step === 1 ? 0 : count - 1) : (active + step + count) % count);
  } else if (event.key === 'Enter' && !list.hidden && active !== -1) {
    event.preventDefault();
    pick(plants[active]);
  } else if (event.key === 'Escape') {
    if (!list.hidden) open(false);
    else {
      box.value = '';
      search('');
    }
  }
});

// Keeps focus in the box when a plant is pressed.
list.addEventListener('mousedown', (event) => event.preventDefault());
list.addEventListener('click', (event) => {
  const option = event.target.closest('[role=option]');
  if (option) pick(plants[[...list.children].indexOf(option)]);
});
document.addEventListener('pointerdown', (event) => {
  if (!results.contains(event.target) && event.target !== box) open(false);
});
