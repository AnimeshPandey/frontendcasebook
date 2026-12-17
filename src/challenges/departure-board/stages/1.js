import { first, onUpdate } from './station.js';

const WIDTH = { time: 5, to: 14, platform: 2, status: 10 };
const body = document.querySelector('#board tbody');

function makeFlap(letter) {
  const flap = document.createElement('span');
  flap.dataset.flap = '';
  flap.textContent = letter;
  return flap;
}

function makeRow(train) {
  const row = document.createElement('tr');
  for (const [key, width] of Object.entries(WIDTH)) {
    const cell = document.createElement('td');
    const letters = train[key].toUpperCase().padEnd(width).slice(0, width);
    cell.append(...[...letters].map(makeFlap));
    row.append(cell);
  }
  return row;
}

function draw(trains) {
  body.replaceChildren(...trains.map(makeRow));
}

draw(first);
onUpdate(draw);
