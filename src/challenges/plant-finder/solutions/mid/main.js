import { get } from 'casebook/net';

// Holds the state and the timers. Knows nothing about the page.
function createSearch({ ask, onChange, pause = 200, patience = 300 }) {
  const answers = new Map();
  let state = { status: 'idle', text: '', plants: [], slow: false };
  let latest = 0;
  let timer;
  let slow;
  let current;
  const set = (patch) => {
    state = { ...state, ...patch };
    onChange(state);
  };

  async function run(text, mine) {
    current?.abort();
    current = new AbortController();
    slow = setTimeout(() => set({ slow: true }), patience);
    try {
      const plants = await ask(text, current.signal);
      answers.set(text, plants);
      if (mine === latest) set({ status: 'done', plants, slow: false });
    } catch (error) {
      if (mine === latest && error.name !== 'AbortError') set({ status: 'failed', slow: false });
    } finally {
      if (mine === latest) clearTimeout(slow);
    }
  }

  function stop() {
    latest += 1;
    clearTimeout(timer);
    clearTimeout(slow);
  }

  function search(raw, wait = pause) {
    const text = raw.trim().toLowerCase();
    stop();
    const mine = latest;
    if (!text || answers.has(text)) {
      current?.abort();
      return set({ status: text ? 'done' : 'idle', text, plants: answers.get(text) ?? [], slow: false });
    }
    set({ status: 'loading', text, slow: false });
    timer = setTimeout(() => run(text, mine), wait);
  }

  return { search, stop, retry: () => search(state.text, 0) };
}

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

let plants = [];
let active = -1;
let pressed = null;
let held = null;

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

function drawList(next) {
  plants = next;
  list.replaceChildren(...next.map((plant) => {
    const option = document.createElement('li');
    option.id = `plant-${plant.id}`;
    option.setAttribute('role', 'option');
    option.textContent = plant.name;
    return option;
  }));
  highlight(-1);
  open(next.length > 0);
}

function tryAgain() {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Try again';
  button.addEventListener('click', () => {
    box.focus();
    finder.retry();
  });
  return button;
}

function draw(state) {
  if (pressed) {
    held = state;
    return;
  }
  list.toggleAttribute('aria-busy', state.status === 'loading' && state.slow);
  if (state.status === 'idle' || state.status === 'done') drawList(state.plants);
  if (state.status === 'idle') status.textContent = '';
  if (state.status === 'loading' && state.slow) status.textContent = 'Looking…';
  if (state.status === 'failed') status.replaceChildren(`Could not search for "${state.text}". `, tryAgain());
  if (state.status === 'done') {
    const count = state.plants.length;
    status.textContent = count ? `${count} plant${count === 1 ? '' : 's'}` : `No plants match "${state.text}".`;
  }
}

const finder = createSearch({ ask: (text, signal) => get(`/plants?q=${encodeURIComponent(text)}`, { signal }), onChange: draw });

function pick(plant) {
  finder.stop();
  box.value = plant.name;
  open(false);
  status.textContent = '';
  picked.textContent = `${plant.name}: ${pounds(plant.price)}`;
}

box.addEventListener('input', (event) => {
  picked.textContent = '';
  if (!event.isComposing) finder.search(box.value);
});
box.addEventListener('compositionend', () => finder.search(box.value));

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
      finder.search('');
    }
  }
});

list.addEventListener('mousedown', (event) => event.preventDefault());
list.addEventListener('pointerdown', (event) => {
  const option = event.target.closest('[role=option]');
  pressed = option ? plants[[...list.children].indexOf(option)] : null;
});
const lift = (choose) => {
  const plant = pressed;
  const state = held;
  pressed = null;
  held = null;
  if (plant && choose) pick(plant);
  else if (state) draw(state);
};
addEventListener('pointerup', () => lift(true));
addEventListener('pointercancel', () => lift(false));
document.addEventListener('pointerdown', (event) => {
  if (!results.contains(event.target) && event.target !== box) open(false);
});
