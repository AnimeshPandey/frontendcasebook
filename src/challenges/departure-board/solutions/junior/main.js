import { first, onUpdate } from './station.js';

const WIDTH = { time: 5, to: 14, platform: 2, status: 10 };
const FLIP = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }];

const body = document.querySelector('#board tbody');
const news = document.querySelector('#news');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const board = new Map();
const timers = new Map();

function fit(text, width) {
  const letters = [...text.toUpperCase()];
  if (letters.length > width) return [...letters.slice(0, width - 1), '.'];
  return [...letters, ...Array(width - letters.length).fill(' ')];
}

function update(flap, next, delay) {
  if (flap.dataset.letter === next) return;
  flap.getAnimations().forEach((a) => a.cancel());
  flap.dataset.letter = next;
  if (calm.matches) {
    flap.textContent = next;
    return;
  }
  const turn = flap.animate(FLIP, { duration: 300, delay });
  turn.finished.then(() => { flap.textContent = next; }, () => {});
}

function setText(cell, text) {
  cell.word.textContent = text;
  let turned = 0;
  fit(text, cell.flaps.length).forEach((letter, i) => {
    if (cell.flaps[i].dataset.letter !== letter) update(cell.flaps[i], letter, 40 * turned++);
  });
}

function makeFlap(letter) {
  const flap = document.createElement('span');
  flap.dataset.flap = '';
  flap.dataset.letter = letter;
  flap.setAttribute('aria-hidden', 'true');
  flap.textContent = letter;
  return flap;
}

function addRow(train) {
  const row = document.createElement('tr');
  const cells = {};
  for (const [key, width] of Object.entries(WIDTH)) {
    const cell = document.createElement('td');
    const word = document.createElement('span');
    word.className = 'sr';
    word.textContent = train[key];
    const flaps = fit(train[key], width).map(makeFlap);
    cell.append(word, ...flaps);
    row.append(cell);
    cells[key] = { word, flaps };
  }
  body.append(row);
  board.set(train.id, { row, cells, train });
}

function removeRow(id) {
  board.get(id).row.remove();
  board.delete(id);
  clearTimeout(timers.get(id));
  timers.delete(id);
}

function dropIfCancelled(train) {
  if (train.status !== 'Cancelled') {
    clearTimeout(timers.get(train.id));
    timers.delete(train.id);
  } else if (!timers.has(train.id)) {
    timers.set(train.id, setTimeout(() => body.append(board.get(train.id).row), 2000));
  }
}

function draw(trains) {
  const messages = [];
  for (const id of [...board.keys()]) {
    if (!trains.some((train) => train.id === id)) removeRow(id);
  }
  for (const train of trains) {
    if (!board.has(train.id)) addRow(train);
    const known = board.get(train.id);
    const changed = Object.keys(WIDTH).filter((key) => known.train[key] !== train[key]);
    for (const key of changed) setText(known.cells[key], train[key]);
    if (changed.length) {
      const now = changed.map((key) => (key === 'platform' ? `platform ${train.platform}` : train[key]));
      messages.push(`${train.to}, ${train.time}, now ${now.join(', ')}.`);
    }
    known.train = train;
    dropIfCancelled(train);
  }
  if (messages.length) news.textContent = messages.length > 2 ? `${messages.length} trains changed.` : messages.join(' ');
}

draw(first);
onUpdate(draw);
