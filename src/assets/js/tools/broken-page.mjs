import { dayNumber, puzzleFor, TRIES } from './spot.mjs';

const root = document.querySelector('.broken');
const stage = root.querySelector('[data-stage]');
const status = root.querySelector('[data-status]');
const reveal = root.querySelector('[data-reveal]');
const all = [...root.querySelectorAll('template[data-puzzle]')];
const n = Number(new URLSearchParams(location.search).get('n')) || dayNumber();
const today = puzzleFor(n, all);
let left = TRIES;
let over = false;

const link = (t) => Object.assign(document.createElement('a'), { href: t.dataset.case, textContent: t.dataset.title });
const say = (t, lead) => [`${lead} ${t.dataset.why} Read the case: `, link(t)];

stage.append(today.content.cloneNode(true));
for (const part of stage.querySelectorAll('[data-p], [data-bug]')) {
  part.tabIndex = 0;
  part.setAttribute('role', 'button');
}

function finish(found) {
  over = true;
  for (const bug of stage.querySelectorAll('[data-bug]')) bug.classList.add('bp-found');
  status.textContent = found ? 'Found it.' : 'Out of tries. The fault is highlighted.';
  reveal.replaceChildren(...say(today, ''));
  reveal.hidden = false;
}

function tap(target) {
  const part = target.closest('[data-p], [data-bug]');
  if (over || !part || !stage.contains(part)) return;
  if (part.matches('[data-bug]')) return finish(true);
  if (part.classList.contains('bp-miss')) return;
  part.classList.add('bp-miss');
  left -= 1;
  if (!left) return finish(false);
  status.textContent = `Not that one. ${left} ${left === 1 ? 'try' : 'tries'} left.`;
}

stage.addEventListener('click', (e) => tap(e.target));
stage.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  tap(e.target);
});

if (n > 1) root.querySelector('[data-yesterday]').replaceChildren(...say(puzzleFor(n - 1, all), 'Yesterday:'));
