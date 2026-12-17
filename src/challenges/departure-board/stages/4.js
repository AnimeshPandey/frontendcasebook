import { first, onUpdate } from './station.js';

const WIDTH = { time: 5, to: 14, platform: 2, status: 10 };
const FLIP = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }];
const body = document.querySelector('#board tbody');
const news = document.querySelector('#news');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const board = new Map();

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
  [...text.toUpperCase().padEnd(cell.flaps.length).slice(0, cell.flaps.length)].forEach((letter, i) => {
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

function makeRow(train) {
  const row = document.createElement('tr');
  const cells = {};
  for (const [key, width] of Object.entries(WIDTH)) {
    const cell = document.createElement('td');
    const word = document.createElement('span');
    word.className = 'sr';
    word.textContent = train[key];
    const letters = train[key].toUpperCase().padEnd(width).slice(0, width);
    const flaps = [...letters].map(makeFlap);
    cell.append(word, ...flaps);
    row.append(cell);
    cells[key] = { word, flaps };
  }
  body.append(row);
  board.set(train.id, { train, cells });
}

function draw(trains) {
  const changes = [];
  for (const train of trains) {
    if (!board.has(train.id)) makeRow(train);
    const known = board.get(train.id);
    for (const key of Object.keys(WIDTH)) {
      if (known.train[key] === train[key]) continue;
      setText(known.cells[key], train[key]);
      changes.push(`${train.to}, ${train.time}, now ${key === 'platform' ? 'platform ' : ''}${train[key]}.`);
    }
    known.train = train;
  }
  if (changes.length) news.textContent = changes.length > 2 ? `${changes.length} trains changed.` : changes.join(' ');
}

draw(first);
onUpdate(draw);
