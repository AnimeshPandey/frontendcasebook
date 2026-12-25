import { rows, perRow, aisles, pence, sold, MAX } from './hall.js';
import { post } from 'casebook/net';

const hall = document.querySelector('#hall');
const total = document.querySelector('#total');
const holdButton = document.querySelector('#hold');
const news = document.querySelector('#news');

const chosen = new Set();
const seats = new Map();
let current = 'A1';
let holding = false;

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

function onKey(event, from, r, n) {
  const to = { ArrowRight: [r, n + 1], ArrowLeft: [r, n - 1], ArrowDown: [r + 1, n], ArrowUp: [r - 1, n], Home: [r, 1], End: [r, perRow] }[event.key];
  if (!to) return;
  event.preventDefault();
  seatAt(...to)?.focus();
}

function onSold(seat) {
  /* blocks */
}

async function hold() {
  if (holding) return;
  if (!chosen.size) return say('Choose at least one seat first.');
  holding = true;
  try {
    const { heldUntil } = await post('/hold', { seats: [...chosen] });
    say(`Held for ${Math.round(heldUntil / 60)} minutes.`);
  } catch (error) {
    const taken = error.body?.taken ?? [];
    for (const id of taken) {
      sold.add(id);
      chosen.delete(id);
      paint(id);
    }
    paintTotal();
    say(taken.length ? `${taken.join(' and ')} went to someone else first. The rest are still yours.` : 'The seats could not be held. Try again.');
  }
  holding = false;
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
      seat.tabIndex = id === current ? 0 : -1;
      seat.addEventListener('click', () => press(id));
      seat.addEventListener('keydown', (event) => onKey(event, seat, r, n));
      seat.addEventListener('focus', () => {
        seats.get(current).tabIndex = -1;
        current = id;
        seat.tabIndex = 0;
      });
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
holdButton.addEventListener('click', hold);
addEventListener('seat-sold', (event) => onSold(event.detail.seat));
