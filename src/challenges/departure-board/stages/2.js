import { first, onUpdate } from './station.js';

const WIDTH = { time: 5, to: 14, platform: 2, status: 10 };
const FLIP = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }];
const body = document.querySelector('#board tbody');
const board = new Map();

function update(flap, next, delay) {
  /* blocks */
}

function setText(flaps, text) {
  let turned = 0;
  [...text.toUpperCase().padEnd(flaps.length).slice(0, flaps.length)].forEach((letter, i) => {
    if (flaps[i].dataset.letter !== letter) update(flaps[i], letter, 40 * turned++);
  });
}

function makeFlap(letter) {
  const flap = document.createElement('span');
  flap.dataset.flap = '';
  flap.dataset.letter = letter;
  flap.textContent = letter;
  return flap;
}

function makeRow(train) {
  const row = document.createElement('tr');
  const cells = {};
  for (const [key, width] of Object.entries(WIDTH)) {
    const cell = document.createElement('td');
    const letters = train[key].toUpperCase().padEnd(width).slice(0, width);
    cells[key] = [...letters].map(makeFlap);
    cell.append(...cells[key]);
    row.append(cell);
  }
  body.append(row);
  board.set(train.id, cells);
}

function draw(trains) {
  for (const train of trains) {
    if (!board.has(train.id)) makeRow(train);
    for (const key of Object.keys(WIDTH)) setText(board.get(train.id)[key], train[key]);
  }
}

draw(first);
onUpdate(draw);
