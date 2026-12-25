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
let latest = 0;
let timer;
let slow;
let request;
let plants = [];
let active = -1;
let pressed = null;
let waiting = null;

const pounds = (pence) => `£${(pence / 100).toFixed(2)}`;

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
  // A finger is down on the list: hold this until it lifts.
  if (pressed) {
    waiting = [found, text];
    return;
  }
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

async function ask(text) {
  if (answers.has(text)) return answers.get(text);
  request?.abort();
  request = new AbortController();
  const found = await get(`/plants?q=${encodeURIComponent(text)}`, { signal: request.signal });
  answers.set(text, found);
  return found;
}

function search(text, wait = 200) {
  const mine = ++latest;
  clearTimeout(timer);
  clearTimeout(slow);
  if (!text || answers.has(text)) {
    request?.abort();
    return show(answers.get(text) ?? [], text);
  }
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

function pick(plant) {
  latest += 1;
  clearTimeout(timer);
  clearTimeout(slow);
  box.value = plant.name;
  open(false);
  status.textContent = '';
  picked.textContent = `${plant.name}: ${pounds(plant.price)}`;
}

const typed = () => search(box.value.trim().toLowerCase());
box.addEventListener('input', (event) => {
  picked.textContent = '';
  if (!event.isComposing) typed();
});
box.addEventListener('compositionend', typed);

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

// Decide on the press, so a list that changes before the release cannot swap the plant.
list.addEventListener('mousedown', (event) => event.preventDefault());
list.addEventListener('pointerdown', (event) => {
  const option = event.target.closest('[role=option]');
  pressed = option ? plants[[...list.children].indexOf(option)] : null;
});
const lift = (choose) => {
  const plant = pressed;
  pressed = null;
  if (plant && choose) pick(plant);
  else if (waiting) show(...waiting);
  waiting = null;
};
addEventListener('pointerup', () => lift(true));
addEventListener('pointercancel', () => lift(false));
document.addEventListener('pointerdown', (event) => {
  if (!results.contains(event.target) && event.target !== box) open(false);
});
