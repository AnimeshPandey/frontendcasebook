import { first, onUpdate } from './station.js';

const WIDTH = { time: 5, to: 14, platform: 2, status: 10 };
const FOLD = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }];
const UNFOLD = [{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }];
const WAIT = 2000;

const body = document.querySelector('#board tbody');
const news = document.querySelector('#news');
const board = new Map();
const waiting = new Map();
let shown = [];

// What changed. Drawing and announcing both read this list.
function diff(before, after) {
  const old = new Map(before.map((train) => [train.id, train]));
  const changes = [];
  for (const train of after) {
    const was = old.get(train.id);
    old.delete(train.id);
    if (!was) changes.push({ type: 'added', train });
    else {
      const keys = Object.keys(WIDTH).filter((key) => was[key] !== train[key]);
      if (keys.length) changes.push({ type: 'changed', train, keys });
    }
  }
  for (const train of old.values()) changes.push({ type: 'removed', train });
  return changes;
}

function fit(text, width) {
  const letters = [...text.toUpperCase()];
  if (letters.length > width) return [...letters.slice(0, width - 1), '.'];
  return [...letters, ...Array(width - letters.length).fill(' ')];
}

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

function write(cell, text) {
  cell.word.textContent = text;
  const letters = fit(text, cell.flaps.length);
  cell.flaps
    .filter((flap, i) => flap.dataset.letter !== letters[i])
    .forEach((flap, turn) => flip(flap, letters[cell.flaps.indexOf(flap)], turn * 40));
}

function makeCell(text, width) {
  const element = document.createElement('td');
  const word = document.createElement('span');
  word.className = 'sr';
  word.textContent = text;
  const flaps = fit(text, width).map((letter) => {
    const flap = document.createElement('span');
    flap.dataset.flap = '';
    flap.dataset.letter = letter;
    flap.setAttribute('aria-hidden', 'true');
    flap.textContent = letter;
    return flap;
  });
  element.append(word, ...flaps);
  return { element, word, flaps };
}

function addRow(train, trains) {
  const row = document.createElement('tr');
  const cells = {};
  for (const [key, width] of Object.entries(WIDTH)) {
    cells[key] = makeCell(train[key], width);
    row.append(cells[key].element);
  }
  const after = trains.slice(trains.indexOf(train) + 1).find((next) => board.has(next.id) && !board.get(next.id).dropped);
  const firstDropped = [...board.values()].find((known) => known.dropped);
  body.insertBefore(row, (after ? board.get(after.id) : firstDropped)?.row ?? null);
  board.set(train.id, { row, cells, dropped: false });
}

function stopWaiting(id) {
  clearTimeout(waiting.get(id));
  waiting.delete(id);
}

function removeRow(id) {
  stopWaiting(id);
  board.get(id).row.remove();
  board.delete(id);
}

function watchCancelled(train) {
  if (train.status !== 'Cancelled') return stopWaiting(train.id);
  if (waiting.has(train.id)) return;
  waiting.set(train.id, setTimeout(() => {
    const known = board.get(train.id);
    known.dropped = true;
    body.append(known.row);
  }, WAIT));
}

function sentence({ train, keys }) {
  const now = keys.map((key) => (key === 'platform' ? `platform ${train.platform}` : train[key]));
  return `${train.to}, ${train.time}, now ${now.join(', ')}.`;
}

function announce(changes) {
  const changed = changes.filter((change) => change.type === 'changed');
  if (!changed.length) return;
  news.textContent = changed.length > 2 ? `${changed.length} trains changed.` : changed.map(sentence).join(' ');
}

function show(trains) {
  const changes = diff(shown, trains);
  for (const { type, train, keys } of changes) {
    if (type === 'added') addRow(train, trains);
    if (type === 'removed') removeRow(train.id);
    if (type === 'changed') for (const key of keys) write(board.get(train.id).cells[key], train[key]);
    if (type !== 'removed') watchCancelled(train);
  }
  announce(changes);
  shown = trains;
}

show(first);
onUpdate(show);
