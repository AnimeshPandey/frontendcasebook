import { rows, perRow, aisles, pence, sold, MAX } from './hall.js';
import { post } from 'casebook/net';

// A grid this time: one tabbable cell, arrows inside, aria-selected for chosen.
const hall = document.querySelector('#hall');
const total = document.querySelector('#total');
const holdButton = document.querySelector('#hold');
const news = document.querySelector('#news');

const chosen = new Set();
const cells = new Map();
let current = 'A1';
let holding = false;

const pounds = (amount) => `£${(amount / 100).toFixed(2)}`;
const say = (text) => { news.textContent = text; };
const id = (row, n) => `${rows[row]}${n}`;

function paint(seat) {
  const cell = cells.get(seat);
  const isSold = sold.has(seat);
  cell.setAttribute('aria-label', `Row ${seat[0]}, seat ${seat.slice(1)}, ${isSold ? 'sold' : pounds(pence(seat[0]))}`);
  cell.setAttribute('aria-selected', String(chosen.has(seat)));
  cell.setAttribute('aria-disabled', String(isSold));
  cell.classList.toggle('sold', isSold);
  cell.classList.toggle('mine', chosen.has(seat));
}

function paintTotal() {
  const sum = [...chosen].reduce((all, seat) => all + pence(seat[0]), 0);
  total.textContent = chosen.size ? `${chosen.size} seat${chosen.size === 1 ? '' : 's'}, ${pounds(sum)}` : 'No seats chosen';
}

function toggle(seat) {
  if (sold.has(seat)) return say(`Row ${seat[0]}, seat ${seat.slice(1)} is sold.`);
  if (!chosen.has(seat) && chosen.size >= MAX) return say(`You can choose up to ${MAX} seats. Give one back to choose another.`);
  if (!chosen.delete(seat)) chosen.add(seat);
  paint(seat);
  paintTotal();
}

function moveTo(seat) {
  cells.get(current).tabIndex = -1;
  current = seat;
  const cell = cells.get(seat);
  cell.tabIndex = 0;
  cell.focus();
}

const KEYS = {
  ArrowRight: (r, n) => [r, Math.min(perRow, n + 1)],
  ArrowLeft: (r, n) => [r, Math.max(1, n - 1)],
  ArrowDown: (r, n) => [Math.min(rows.length - 1, r + 1), n],
  ArrowUp: (r, n) => [Math.max(0, r - 1), n],
  Home: (r) => [r, 1],
  End: (r) => [r, perRow],
};

function onKey(event, seat) {
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    return toggle(seat);
  }
  const move = KEYS[event.key];
  if (!move) return;
  event.preventDefault();
  moveTo(id(...move(rows.indexOf(seat[0]), Number(seat.slice(1)))));
}

// Runs of exactly one empty seat this choice made, where a better choice existed.
function lonelySeats() {
  const edges = [0, ...aisles, perRow];
  const found = [];
  for (const row of rows) {
    for (let b = 0; b < edges.length - 1; b++) {
      const block = Array.from({ length: edges[b + 1] - edges[b] }, (_, i) => `${row}${edges[b] + i + 1}`);
      const gaps = block.reduce((all, seat) => {
        if (sold.has(seat)) all.push([]);
        else all.at(-1).push(seat);
        return all;
      }, [[]]);
      for (const gap of gaps) {
        const mine = gap.filter((seat) => chosen.has(seat)).length;
        if (!mine || gap.length === mine + 1) continue;
        gap.forEach((seat, i) => {
          const alone = !chosen.has(seat) && (i === 0 || chosen.has(gap[i - 1])) && (i === gap.length - 1 || chosen.has(gap[i + 1]));
          if (alone) found.push(seat);
        });
      }
    }
  }
  return found;
}

async function hold() {
  if (holding) return;
  if (!chosen.size) return say('Choose at least one seat first.');
  const lonely = lonelySeats();
  if (lonely.length) return say(`That would leave ${lonely.join(' and ')} on ${lonely.length === 1 ? 'its' : 'their'} own. Add ${lonely.length === 1 ? 'it' : 'one'}, or move a seat.`);
  holding = true;
  try {
    const { heldUntil } = await post('/hold', { seats: [...chosen] });
    say(`Held for ${Math.round(heldUntil / 60)} minutes.`);
  } catch (error) {
    const taken = error.body?.taken ?? [];
    for (const seat of taken) onSold(seat, false);
    say(taken.length ? `${taken.join(' and ')} ${taken.length === 1 ? 'was' : 'were'} just taken. The rest are still yours.` : 'The seats could not be held. Try again.');
  }
  holding = false;
}

function onSold(seat, tell = true) {
  sold.add(seat);
  const wasMine = chosen.delete(seat);
  paint(seat);
  paintTotal();
  if (wasMine && tell) say(`Seat ${seat} has just been sold. It is no longer yours.`);
}

hall.setAttribute('role', 'grid');
hall.setAttribute('aria-label', 'Seats');
for (const [r, row] of rows.entries()) {
  const line = document.createElement('div');
  line.className = 'row';
  line.setAttribute('role', 'row');
  const header = document.createElement('span');
  header.className = 'letter';
  header.setAttribute('role', 'rowheader');
  header.textContent = row;
  line.append(header);
  for (let n = 1; n <= perRow; n++) {
    const seat = id(r, n);
    const cell = document.createElement('span');
    cell.className = aisles.includes(n - 1) ? 'seat aisle' : 'seat';
    cell.setAttribute('role', 'gridcell');
    cell.tabIndex = seat === current ? 0 : -1;
    cell.addEventListener('click', () => {
      moveTo(seat);
      toggle(seat);
    });
    cell.addEventListener('keydown', (event) => onKey(event, seat));
    cell.addEventListener('focus', () => {
      if (seat !== current) moveTo(seat);
    });
    cells.set(seat, cell);
    line.append(cell);
    paint(seat);
  }
  hall.append(line);
}
paintTotal();

holdButton.addEventListener('click', hold);
addEventListener('seat-sold', (event) => onSold(event.detail.seat));
