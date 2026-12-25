import { rows, perRow, aisles, pence, sold, MAX } from './hall.js';

const hall = document.querySelector('#hall');
const total = document.querySelector('#total');
const news = document.querySelector('#news');

const chosen = new Set();
const seats = new Map();

const pounds = (amount) => `£${(amount / 100).toFixed(2)}`;
const say = (text) => { news.textContent = text; };
const seatAt = (r, n) => seats.get(`${rows[r]}${n}`) ?? null;

function paint(id) {
  const seat = seats.get(id);
  seat.sold = sold.has(id);
  seat.setAttribute('aria-label', `Row ${id[0]}, seat ${id.slice(1)}, ${seat.sold ? 'sold' : pounds(pence(id[0]))}`);
  seat.setAttribute('aria-pressed', String(chosen.has(id)));
  seat.setAttribute('aria-disabled', String(seat.sold));
  seat.classList.toggle('sold', seat.sold);
  seat.classList.toggle('mine', chosen.has(id));
}

function paintTotal() {
  const sum = [...chosen].reduce((all, id) => all + pence(id[0]), 0);
  total.textContent = chosen.size ? `${chosen.size} seat${chosen.size === 1 ? '' : 's'}, ${pounds(sum)}` : 'No seats chosen';
}

function press(id) {
  if (sold.has(id)) return say(`Row ${id[0]}, seat ${id.slice(1)} is sold.`);
  if (!chosen.has(id) && chosen.size >= MAX) return say(`You can choose up to ${MAX} seats. Give one back to choose another.`);
  if (!chosen.delete(id)) chosen.add(id);
  paint(id);
  paintTotal();
}

function onKey(event, current, row, col) {
  /* blocks */
}

function jump(event, current, r) {
  const next = seatAt(r, event.key === 'Home' ? 1 : perRow);
  event.preventDefault();
  current.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}

function drawAll() {
  for (const [r, row] of rows.entries()) {
    const line = document.createElement('div');
    line.className = 'row';
    for (let n = 1; n <= perRow; n++) {
      const id = row + n;
      const seat = document.createElement('button');
      seat.type = 'button';
      seat.className = aisles.includes(n - 1) ? 'seat aisle' : 'seat';
      seat.tabIndex = id === 'A1' ? 0 : -1;
      seat.addEventListener('click', () => press(id));
      seat.addEventListener('keydown', (event) => (event.key === 'Home' || event.key === 'End' ? jump(event, seat, r) : onKey(event, seat, r, n)));
      seats.set(id, seat);
      line.append(seat);
      paint(id);
    }
    hall.append(line);
  }
}

hall.setAttribute('role', 'group');
hall.setAttribute('aria-label', 'Seats. Use the arrow keys to move.');
drawAll();
paintTotal();
