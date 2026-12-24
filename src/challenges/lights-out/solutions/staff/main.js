import { rows, perRow, aisles, pence, sold, MAX } from './hall.js';
import { post } from 'casebook/net';

// The rules: plain data in, answers out. Another hall shape needs only a new hall.js.
const rules = {
  seatsIn(row) {
    const edges = [0, ...aisles, perRow];
    return edges.slice(1).map((end, b) => Array.from({ length: end - edges[b] }, (_, i) => `${row}${edges[b] + i + 1}`));
  },
  canChoose(seat, { taken, mine }) {
    if (taken.has(seat)) return 'sold';
    if (!mine.has(seat) && mine.size >= MAX) return 'full';
    return 'ok';
  },
  total: (mine) => [...mine].reduce((sum, seat) => sum + pence(seat[0]), 0),
  // Gaps are judged as they were before this person chose; a single seat nobody could avoid is allowed.
  lonelySeats({ taken, mine }) {
    const lonely = [];
    for (const row of rows) {
      for (const block of rules.seatsIn(row)) {
        const gaps = [[]];
        for (const seat of block) (taken.has(seat) ? gaps.push([]) : gaps.at(-1).push(seat));
        for (const gap of gaps) {
          const picked = gap.filter((seat) => mine.has(seat)).length;
          if (!picked || gap.length === picked + 1) continue;
          let run = [];
          for (const seat of [...gap, null]) {
            if (seat && !mine.has(seat)) run.push(seat);
            else {
              if (run.length === 1) lonely.push(run[0]);
              run = [];
            }
          }
        }
      }
    }
    return lonely;
  },
};

const hall = document.querySelector('#hall');
const total = document.querySelector('#total');
const holdButton = document.querySelector('#hold');
const news = document.querySelector('#news');
const state = { taken: sold, mine: new Set(), holding: false, focus: 'A1' };
const buttons = new Map();

const pounds = (amount) => `£${(amount / 100).toFixed(2)}`;
const place = (seat) => `Row ${seat[0]}, seat ${seat.slice(1)}`;
const list = (seats) => (seats.length > 1 ? `${seats.slice(0, -1).join(', ')} and ${seats.at(-1)}` : seats[0]);
const say = (text) => { news.textContent = text; };

function paint(seat) {
  const button = buttons.get(seat);
  const isSold = state.taken.has(seat);
  button.setAttribute('aria-label', `${place(seat)}, ${isSold ? 'sold' : pounds(pence(seat[0]))}`);
  button.setAttribute('aria-pressed', String(state.mine.has(seat)));
  button.setAttribute('aria-disabled', String(isSold));
  button.classList.toggle('sold', isSold);
  button.classList.toggle('mine', state.mine.has(seat));
}

function paintTotal() {
  const { size } = state.mine;
  total.textContent = size ? `${size} seat${size === 1 ? '' : 's'}, ${pounds(rules.total(state.mine))}` : 'No seats chosen';
}

function press(seat) {
  const verdict = rules.canChoose(seat, state);
  if (verdict === 'sold') return say(`${place(seat)} is sold.`);
  if (verdict === 'full') return say(`You can choose up to ${MAX} seats. Give one back to choose another.`);
  if (!state.mine.delete(seat)) state.mine.add(seat);
  paint(seat);
  paintTotal();
}

// Changes each seat in place, so focus on any of them survives.
function lose(seats) {
  const lost = seats.filter((seat) => state.mine.has(seat));
  for (const seat of seats) {
    state.taken.add(seat);
    state.mine.delete(seat);
    paint(seat);
  }
  paintTotal();
  return lost;
}

async function hold() {
  if (state.holding) return;
  if (!state.mine.size) return say('Choose at least one seat first.');
  const lonely = rules.lonelySeats(state);
  if (lonely.length) return say(`That would leave ${list(lonely)} on ${lonely.length === 1 ? 'its' : 'their'} own. Add ${lonely.length === 1 ? 'it' : 'one'}, or move a seat.`);
  state.holding = true;
  holdButton.setAttribute('aria-disabled', 'true');
  try {
    const { heldUntil } = await post('/hold', { seats: [...state.mine] });
    say(`Held for ${Math.round(heldUntil / 60)} minutes.`);
  } catch (error) {
    const lost = error.status === 409 ? lose(error.body?.taken ?? []) : [];
    if (lost.length) say(`${list(lost)} went to someone else first. ${state.mine.size ? 'The rest are still yours.' : 'Choose other seats to carry on.'}`);
    else say('The seats could not be held. Try again.');
  }
  state.holding = false;
  holdButton.removeAttribute('aria-disabled');
}

const MOVES = {
  ArrowRight: (r, n) => [r, Math.min(perRow, n + 1)],
  ArrowLeft: (r, n) => [r, Math.max(1, n - 1)],
  ArrowDown: (r, n) => [Math.min(rows.length - 1, r + 1), n],
  ArrowUp: (r, n) => [Math.max(0, r - 1), n],
  Home: (r) => [r, 1],
  End: (r) => [r, perRow],
};

function onKey(event, seat) {
  const move = MOVES[event.key];
  if (!move) return;
  event.preventDefault();
  const [r, n] = move(rows.indexOf(seat[0]), Number(seat.slice(1)));
  buttons.get(`${rows[r]}${n}`).focus();
}

hall.setAttribute('role', 'group');
hall.setAttribute('aria-label', 'Seats, by row. Arrow keys move between seats.');
for (const row of rows) {
  const line = document.createElement('div');
  line.className = 'row';
  line.setAttribute('role', 'group');
  line.setAttribute('aria-label', `Row ${row}`);
  const letter = document.createElement('span');
  letter.className = 'letter';
  letter.setAttribute('aria-hidden', 'true');
  letter.textContent = row;
  line.append(letter);
  for (const [b, block] of rules.seatsIn(row).entries()) {
    for (const seat of block) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = b && seat === block[0] ? 'seat aisle' : 'seat';
      button.tabIndex = seat === state.focus ? 0 : -1;
      button.addEventListener('click', () => press(seat));
      button.addEventListener('keydown', (event) => onKey(event, seat));
      button.addEventListener('focus', () => {
        buttons.get(state.focus).tabIndex = -1;
        state.focus = seat;
        button.tabIndex = 0;
      });
      buttons.set(seat, button);
      line.append(button);
      paint(seat);
    }
  }
  hall.append(line);
}
paintTotal();

holdButton.addEventListener('click', hold);
addEventListener('seat-sold', (event) => {
  const [lost] = lose([event.detail.seat]);
  if (lost) say(`Seat ${lost} has just been sold, so it is no longer yours.`);
});
