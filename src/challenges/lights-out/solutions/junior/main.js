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
const blockOf = (n) => aisles.filter((edge) => n > edge).length;
const say = (text) => { news.textContent = text; };

function paint(id) {
  const seat = seats.get(id);
  const isSold = sold.has(id) && !chosen.has(id);
  seat.setAttribute('aria-label', `Row ${id[0]}, seat ${id.slice(1)}, ${isSold ? 'sold' : pounds(pence(id[0]))}`);
  seat.setAttribute('aria-pressed', String(chosen.has(id)));
  seat.setAttribute('aria-disabled', String(isSold));
  seat.classList.toggle('sold', isSold);
  seat.classList.toggle('mine', chosen.has(id));
}

function paintTotal() {
  const sum = [...chosen].reduce((all, id) => all + pence(id[0]), 0);
  total.textContent = chosen.size ? `${chosen.size} seat${chosen.size === 1 ? '' : 's'}, ${pounds(sum)}` : 'No seats chosen';
}

function press(id) {
  if (sold.has(id) && !chosen.has(id)) return say(`Row ${id[0]}, seat ${id.slice(1)} is sold.`);
  if (chosen.has(id)) chosen.delete(id);
  else if (chosen.size >= MAX) return say(`You can choose up to ${MAX} seats. Give one back to choose another.`);
  else chosen.add(id);
  paint(id);
  paintTotal();
}

// One seat is in the Tab order: the last one focused.
function rove(id) {
  seats.get(current).tabIndex = -1;
  current = id;
  seats.get(id).tabIndex = 0;
}

function onKey(event, id) {
  const row = rows.indexOf(id[0]);
  const n = Number(id.slice(1));
  const to = {
    ArrowRight: [row, Math.min(perRow, n + 1)],
    ArrowLeft: [row, Math.max(1, n - 1)],
    ArrowDown: [Math.min(rows.length - 1, row + 1), n],
    ArrowUp: [Math.max(0, row - 1), n],
    Home: [row, 1],
    End: [row, perRow],
  }[event.key];
  if (!to) return;
  event.preventDefault();
  seats.get(rows[to[0]] + to[1]).focus();
}

// A run of exactly one empty seat, made by this choice, that the person could have avoided.
function lonelySeats() {
  const lonely = [];
  for (const row of rows) {
    for (let block = 0; block <= aisles.length; block++) {
      const ids = [];
      for (let n = 1; n <= perRow; n++) if (blockOf(n) === block) ids.push(row + n);
      let gap = [];
      for (const id of [...ids, null]) {
        if (id && !sold.has(id)) { gap.push(id); continue; }
        const mine = gap.filter((s) => chosen.has(s));
        if (mine.length && gap.length !== mine.length + 1) {
          let run = [];
          for (const s of [...gap, null]) {
            if (s && !chosen.has(s)) run.push(s);
            else {
              if (run.length === 1) lonely.push(run[0]);
              run = [];
            }
          }
        }
        gap = [];
      }
    }
  }
  return lonely;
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
    if (!taken.length) say('The seats could not be held. Try again.');
    for (const id of taken) {
      sold.add(id);
      chosen.delete(id);
      paint(id);
    }
    paintTotal();
    if (taken.length) say(`${taken.join(' and ')} ${taken.length === 1 ? 'was' : 'were'} just taken. The rest are still yours.`);
  }
  holding = false;
}

hall.setAttribute('role', 'group');
hall.setAttribute('aria-label', 'Seats. Use the arrow keys to move.');
for (const row of rows) {
  const line = document.createElement('div');
  line.className = 'row';
  const letter = document.createElement('span');
  letter.className = 'letter';
  letter.setAttribute('aria-hidden', 'true');
  letter.textContent = row;
  line.append(letter);
  for (let n = 1; n <= perRow; n++) {
    const id = row + n;
    const seat = document.createElement('button');
    seat.type = 'button';
    seat.className = aisles.includes(n - 1) ? 'seat aisle' : 'seat';
    seat.tabIndex = id === current ? 0 : -1;
    seat.addEventListener('click', () => press(id));
    seat.addEventListener('keydown', (event) => onKey(event, id));
    seat.addEventListener('focus', () => rove(id));
    seats.set(id, seat);
    line.append(seat);
    paint(id);
  }
  hall.append(line);
}
paintTotal();

holdButton.addEventListener('click', hold);
addEventListener('seat-sold', ({ detail: { seat: id } }) => {
  sold.add(id);
  const wasMine = chosen.delete(id);
  paint(id);
  paintTotal();
  if (wasMine) say(`Seat ${id} has just been sold. It is no longer yours.`);
});
