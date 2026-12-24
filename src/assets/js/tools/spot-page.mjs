import { h, fill } from './shared.mjs';
import { dayNumber, puzzleFor, guess, shareText, TRIES } from './spot.mjs';

const root = document.querySelector('[data-tool="spot"]');
const $ = (s) => root.querySelector(s);
const puzzles = JSON.parse($('[data-puzzles]').textContent);
const KEY = 'casebook-spot-v1';
const today = dayNumber();
let played = {};
try {
  played = JSON.parse(localStorage.getItem(KEY)) || {};
} catch {}
let now;

function current() {
  const i = Number((/^#puzzle-(\d+)$/.exec(location.hash) || [])[1]) - 1;
  if (puzzles[i]) return { p: puzzles[i], n: null, i };
  const p = puzzleFor(today, puzzles);
  return { p, n: today, i: puzzles.indexOf(p) };
}

function mount() {
  now = current();
  const { p, n, i } = now;
  $('[data-title]').textContent = n ? `Today's bug, number ${n}` : `Puzzle ${i + 1} of ${puzzles.length}`;
  fill($('[data-code]'), p.code.map((text, k) => h('li', {}, h('button', { type: 'button', class: 'tool-line', 'data-line': String(k + 1) },
    h('span', { class: 'spot-num', 'aria-hidden': 'true' }, String(k + 1)),
    h('span', {}, h('span', { class: 'visually-hidden' }, `Line ${k + 1}: `), h('code', {}, text), h('span', { class: 'visually-hidden', 'data-note': '' }))))));
  update();
}

function update() {
  const { p, n, i } = now;
  const picks = played[p.slug] || [];
  const r = guess(p, picks);
  for (const b of root.querySelectorAll('[data-line]')) {
    const line = Number(b.dataset.line);
    const bug = p.bug.includes(line);
    const picked = picks.includes(line);
    b.classList.toggle('is-miss', picked && !bug);
    b.classList.toggle('is-hit', picked && bug);
    b.classList.toggle('is-answer', r.over && !r.found && bug);
    b.toggleAttribute('aria-disabled', r.over || picked);
    b.querySelector('[data-note]').textContent = (picked || r.over) && bug ? ' (the bug)' : picked ? ' (not this one)' : '';
  }
  const left = TRIES - picks.length;
  $('[data-status]').textContent = r.found ? `Found it on try ${r.tries} of ${TRIES}.`
    : r.over ? `Not this time. The bug is on line ${p.bug.join(' and ')}.`
    : picks.length ? `Not line ${picks.at(-1)}. ${left} ${left === 1 ? 'try' : 'tries'} left.` : '';
  const reveal = $('[data-reveal]');
  reveal.hidden = !r.over;
  if (r.over) {
    const next = puzzles.findIndex((q, k) => k !== i && !played[q.slug]);
    fill(reveal,
      h('p', {}, h('b', {}, 'Why it breaks. '), p.why),
      h('p', {}, h('b', {}, 'The fix. '), p.fix),
      h('p', {}, 'From the case ', h('a', { href: p.url }, p.title), ', which shows the whole fix and how to test it.'),
      h('pre', { class: 'tool-code spot-share', tabindex: '0', 'aria-label': 'Your result' }, shareText(n, p, picks, `${location.origin}/tools/spot/`)),
      h('div', { class: 'tool-samples' }, h('button', { type: 'button', class: 'btn btn--primary', 'data-share': '' }, 'Share your result')),
      h('p', { class: 'tool-note', role: 'status', 'data-shared': '' }),
      h('p', {}, n ? `A new puzzle tomorrow. ` : '', next >= 0 ? h('a', { href: `#puzzle-${next + 1}` }, `Play puzzle ${next + 1}`) : 'You have played every puzzle.'));
  }
  fill($('[data-archive]'), puzzles.map((q, k) => {
    const g = played[q.slug] && guess(q, played[q.slug]);
    return h('li', {}, h('a', { href: `#puzzle-${k + 1}`, 'aria-current': k === i ? 'true' : null }, g && g.over ? `${k + 1}. ${q.title}, ${g.found ? 'found' : 'missed'}` : `Puzzle ${k + 1}`));
  }));
}

root.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-line]');
  if (b && !b.hasAttribute('aria-disabled')) {
    const { p } = now;
    played[p.slug] = [...(played[p.slug] || []), Number(b.dataset.line)];
    try {
      localStorage.setItem(KEY, JSON.stringify(played));
    } catch {}
    update();
    return;
  }
  if (e.target.closest('[data-share]')) {
    const text = $('.spot-share').textContent;
    const note = $('[data-shared]');
    if (navigator.share) {
      try {
        return await navigator.share({ text });
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = 'Copied your result.';
    } catch {
      note.textContent = 'Could not copy. Select your result above and copy it.';
    }
  }
});
addEventListener('hashchange', () => {
  mount();
  $('[data-title]').scrollIntoView({ block: 'start' });
});
mount();
