import { get } from 'casebook/net';

// Each new call cancels the one before, so only the newest question is ever in flight.
function newestOnly(ask) {
  let current;
  return (text) => {
    current?.abort();
    current = new AbortController();
    return ask(text, current.signal);
  };
}

// Keeps answers, never failures. A real shop would also cap the size and expire them.
function remembered(ask) {
  const answers = new Map();
  const wrapped = async (text) => {
    if (answers.has(text)) return answers.get(text);
    const value = await ask(text);
    answers.set(text, value);
    return value;
  };
  wrapped.peek = (text) => answers.get(text);
  return wrapped;
}

function createSearch({ ask, onChange, pause = 200, patience = 300 }) {
  let state = { status: 'idle', text: '', plants: [], slow: false };
  let latest = 0;
  let timer;
  let slow;
  const set = (patch) => {
    state = { ...state, ...patch };
    onChange(state);
  };
  const stop = () => {
    latest += 1;
    clearTimeout(timer);
    clearTimeout(slow);
  };

  async function run(text, mine) {
    slow = setTimeout(() => set({ slow: true }), patience);
    try {
      const plants = await ask(text);
      if (mine === latest) set({ status: 'done', plants, slow: false });
    } catch (error) {
      if (mine === latest && error.name !== 'AbortError') set({ status: 'failed', slow: false });
    } finally {
      if (mine === latest) clearTimeout(slow);
    }
  }

  function search(raw, wait = pause) {
    const text = raw.trim().toLowerCase();
    stop();
    const known = text && ask.peek?.(text);
    if (!text || known) return set({ status: text ? 'done' : 'idle', text, plants: known || [], slow: false });
    set({ status: 'loading', text, slow: false });
    const mine = latest;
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

const view = { plants: [], active: -1 };
let pressedId = null;
let waiting = null;

const pounds = (pence) => `£${(pence / 100).toFixed(2)}`;
const option = (i) => list.children[i];

function highlight(i) {
  view.active = i;
  for (const [n, el] of [...list.children].entries()) el.setAttribute('aria-selected', String(n === i));
  if (i === -1) box.removeAttribute('aria-activedescendant');
  else box.setAttribute('aria-activedescendant', option(i).id);
}

function open(yes) {
  list.hidden = !yes;
  box.setAttribute('aria-expanded', String(yes));
  if (!yes) highlight(-1);
}

function drawList(plants) {
  const kept = view.plants[view.active]?.id;
  view.plants = plants;
  list.replaceChildren(...plants.map((plant) => {
    const el = document.createElement('li');
    el.id = `plant-${plant.id}`;
    el.dataset.id = plant.id;
    el.setAttribute('role', 'option');
    el.textContent = plant.name;
    return el;
  }));
  highlight(plants.findIndex((plant) => plant.id === kept));
  open(plants.length > 0);
}

const message = {
  idle: () => '',
  loading: (s) => (s.slow ? 'Looking…' : null),
  done: (s) => (s.plants.length ? `${s.plants.length} plant${s.plants.length === 1 ? '' : 's'}` : `No plants match "${s.text}".`),
  failed: (s) => {
    const again = document.createElement('button');
    again.type = 'button';
    again.textContent = 'Try again';
    again.addEventListener('click', () => {
      box.focus();
      finder.retry();
    });
    return [`Could not search for "${s.text}". `, again];
  },
};

function draw(state) {
  // While a finger is down, only the newest state waits; it lands on release.
  if (pressedId !== null) {
    waiting = state;
    return;
  }
  list.toggleAttribute('aria-busy', state.status === 'loading' && state.slow);
  if (state.status === 'idle' || state.status === 'done') drawList(state.plants);
  const said = message[state.status](state);
  if (said !== null) status.replaceChildren(...[said].flat());
}

const finder = createSearch({
  ask: remembered(newestOnly((text, signal) => get(`/plants?q=${encodeURIComponent(text)}`, { signal }))),
  onChange: draw,
});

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
  const count = view.plants.length;
  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && count) {
    event.preventDefault();
    open(true);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    highlight(view.active === -1 ? (step === 1 ? 0 : count - 1) : (view.active + step + count) % count);
  } else if (event.key === 'Enter' && !list.hidden && view.active !== -1) {
    event.preventDefault();
    pick(view.plants[view.active]);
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
  pressedId = event.target.closest('[role=option]')?.dataset.id ?? null;
});
const lift = (choose) => {
  const plant = view.plants.find((p) => String(p.id) === pressedId);
  const state = waiting;
  pressedId = null;
  waiting = null;
  if (plant && choose) pick(plant);
  else if (state) draw(state);
};
addEventListener('pointerup', () => lift(true));
addEventListener('pointercancel', () => lift(false));
document.addEventListener('pointerdown', (event) => {
  if (!results.contains(event.target) && event.target !== box) open(false);
});
