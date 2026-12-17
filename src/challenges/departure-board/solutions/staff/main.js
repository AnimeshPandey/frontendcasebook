import { first, onUpdate } from './station.js';

const FOLD = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }];
const UNFOLD = [{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }];
const WAIT = 2000;

// Plain functions: no page needed to test any of these.

const cancelled = (train) => train.status === 'Cancelled';

function fit(text, width) {
  const letters = [...text.toUpperCase()];
  if (letters.length > width) return [...letters.slice(0, width - 1), '.'];
  return [...letters, ...Array(width - letters.length).fill(' ')];
}

function diff(before, after, keys) {
  const old = new Map(before.map((train) => [train.id, train]));
  return after.flatMap((train) => {
    const was = old.get(train.id);
    const changed = was ? keys.filter((key) => was[key] !== train[key]) : [];
    return changed.length ? [{ train, changed }] : [];
  });
}

function noteCancelled(trains, cancelledAt, now) {
  return new Map(trains.filter(cancelled).map((train) => [train.id, cancelledAt.get(train.id) ?? now]));
}

function order(trains, cancelledAt, now) {
  const dropped = (train) => now - cancelledAt.get(train.id) >= WAIT;
  return [
    ...trains.filter((train) => !dropped(train)),
    ...trains.filter(dropped).sort((a, b) => cancelledAt.get(a.id) - cancelledAt.get(b.id)),
  ];
}

// One flap.

async function flip(flap, next, delay) {
  flap.getAnimations().forEach((a) => a.cancel());
  flap.dataset.letter = next;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    flap.textContent = next;
    return;
  }
  try {
    await flap.animate(FOLD, { duration: 150, delay, easing: 'ease-in' }).finished;
    flap.textContent = next;
    await flap.animate(UNFOLD, { duration: 150, easing: 'ease-out' }).finished;
  } catch {
    // A newer flip cancelled this one and owns the flap now.
  }
}

// A board for any columns.

function createBoard({ body, news, columns }) {
  const rows = new Map();
  const keys = columns.map((column) => column.key);
  let shown = [];
  let cancelledAt = new Map();
  let timer;

  function makeFlap(letter) {
    const flap = document.createElement('span');
    flap.dataset.flap = '';
    flap.dataset.letter = letter;
    flap.setAttribute('aria-hidden', 'true');
    flap.textContent = letter;
    return flap;
  }

  function makeRow(train) {
    const element = document.createElement('tr');
    const cells = {};
    for (const { key, width } of columns) {
      const cell = document.createElement('td');
      const word = document.createElement('span');
      word.className = 'sr';
      word.textContent = train[key];
      const flaps = fit(train[key], width).map(makeFlap);
      cell.append(word, ...flaps);
      element.append(cell);
      cells[key] = { word, flaps };
    }
    return { element, cells };
  }

  function write({ word, flaps }, text) {
    word.textContent = text;
    const letters = fit(text, flaps.length);
    let turn = 0;
    flaps.forEach((flap, i) => {
      if (flap.dataset.letter !== letters[i]) flip(flap, letters[i], 40 * turn++);
    });
  }

  function place() {
    const now = performance.now();
    order(shown, cancelledAt, now).forEach((train, i) => {
      const { element } = rows.get(train.id);
      if (body.children[i] !== element) body.insertBefore(element, body.children[i] ?? null);
    });
    const waits = [...cancelledAt.values()].map((at) => at + WAIT - now).filter((ms) => ms > 0);
    clearTimeout(timer);
    if (waits.length) timer = setTimeout(place, Math.min(...waits));
  }

  function announce(changes) {
    if (!changes.length) return;
    const say = ({ train, changed }) => {
      const now = columns.filter(({ key }) => changed.includes(key)).map(({ key, say: words = (v) => v }) => words(train[key]));
      return `${train.to}, ${train.time}, now ${now.join(', ')}.`;
    };
    news.textContent = changes.length > 2 ? `${changes.length} trains changed.` : changes.map(say).join(' ');
  }

  return function show(trains) {
    const changes = diff(shown, trains, keys);
    for (const [id, { element }] of rows) {
      if (trains.some((train) => train.id === id)) continue;
      element.remove();
      rows.delete(id);
    }
    for (const train of trains) if (!rows.has(train.id)) rows.set(train.id, makeRow(train));
    for (const { train, changed } of changes) {
      for (const key of changed) write(rows.get(train.id).cells[key], train[key]);
    }
    cancelledAt = noteCancelled(trains, cancelledAt, performance.now());
    shown = trains;
    place();
    announce(changes);
  };
}

const show = createBoard({
  body: document.querySelector('#board tbody'),
  news: document.querySelector('#news'),
  columns: [
    { key: 'time', width: 5 },
    { key: 'to', width: 14 },
    { key: 'platform', width: 2, say: (platform) => `platform ${platform}` },
    { key: 'status', width: 10 },
  ],
});

show(first);
onUpdate(show);
