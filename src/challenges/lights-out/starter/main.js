import { rows, perRow, sold } from './hall.js';

const hall = document.querySelector('#hall');
const total = document.querySelector('#total');
let chosen = [];

for (const row of rows) {
  const line = document.createElement('div');
  line.className = 'row';
  for (let n = 1; n <= perRow; n++) {
    const seat = document.createElement('div');
    seat.className = 'seat' + (sold.has(row + n) ? ' sold' : '');
    seat.onclick = () => {
      seat.classList.toggle('mine');
      chosen.push(row + n);
      total.textContent = chosen.length * 8.5 + ' pounds';
    };
    line.append(seat);
  }
  hall.append(line);
}
