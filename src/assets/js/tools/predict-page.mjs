import { h, fill, caseMap, caseLine } from './shared.mjs';
import { TOPICS, STORE_KEY, queue, nextId, tally, shuffle, score, runSnippet, readProgress, writeProgress } from './predict.mjs';
import { BANK, SOURCES } from './predict-bank.mjs';

const root = document.querySelector('[data-tool="predict"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const status = $('[data-status]');
const topicSel = $('[data-topic]');
const byId = new Map(BANK.map((s) => [s.id, s]));
const LABEL = Object.fromEntries([['mixed', 'Mixed'], ...TOPICS.map((t) => [t.id, t.label])]);
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const nth = (i) => NTH[i] || `number ${i + 1}`;
const q = (line) => `“${line}”`;
const list = (lines) => lines.map(q).join(', ');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

let progress = load();
let state = null;

function load() {
  try {
    return readProgress(localStorage.getItem(STORE_KEY) || '', BANK);
  } catch {
    return {};
  }
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, writeProgress(progress));
  } catch {}
}

function say(text, bad) {
  status.textContent = text;
  status.classList.toggle('tool-status--bad', Boolean(bad));
}

function renderTally() {
  const topic = topicSel.value;
  const t = tally(BANK, topic, progress);
  $('[data-tally]').textContent = t.answered
    ? `${LABEL[topic]}: ${t.answered} of ${t.total} answered, ${t.right} right. Saved in this browser only.`
    : `${LABEL[topic]}: none of ${t.total} answered yet.`;
  $('[data-clear]').hidden = !Object.keys(progress).length;
}

function show(id) {
  const s = byId.get(id);
  const pool = shuffle(s.expected);
  state = { s, pool, placed: [], done: false };
  const order = queue(BANK, topicSel.value);
  $('[data-title]').textContent = `Snippet ${order.findIndex((x) => x.id === id) + 1} of ${order.length}`;
  const before = id in progress ? (progress[id] ? ' You got this one right before.' : ' You had this one out of order before.') : '';
  $('[data-meta]').textContent = `${LABEL[s.topic]}, ${s.level}. ${plural(s.expected.length, 'line', 'lines')} to place.${before}`;
  $('[data-code]').textContent = s.code;
  $('[data-snippet]').hidden = false;
  $('[data-build]').hidden = false;
  $('[data-out]').hidden = true;
  renderBuild();
}

function renderBuild() {
  const left = state.pool.filter((line) => !state.placed.includes(line));
  fill($('[data-pool]'), left.map((line) =>
    h('li', {}, h('button', { type: 'button', class: 'tool-line', 'data-line': line }, line))));
  if (!left.length) fill($('[data-pool]'), h('li', { class: 'tool-note' }, 'All placed. Run it to see the real order.'));
  fill($('[data-order]'), state.placed.map((line, i) =>
    h('li', { class: 'tool-placed' },
      h('code', { class: 'tool-placed__text' }, line),
      h('button', { type: 'button', class: 'btn btn--ghost tool-undo', 'data-undo': String(i) }, 'Undo', h('span', { class: 'visually-hidden' }, ` ${line}`)))));
  $('[data-empty]').hidden = state.placed.length > 0;
}

function orderSoFar() {
  const left = state.s.expected.length - state.placed.length;
  const now = state.placed.length ? `Your order: ${list(state.placed)}.` : 'Your order is empty.';
  return `${now} ${left ? `${plural(left, 'line', 'lines')} left.` : 'All placed; Run it when ready.'}`;
}

function focusPool(i) {
  const btns = $('[data-pool]').querySelectorAll('button');
  if (btns.length) btns[Math.min(i, btns.length - 1)].focus();
  else $('[data-run]').focus();
}

function place(line) {
  if (!state || state.done || state.placed.includes(line)) return;
  const i = [...$('[data-pool]').querySelectorAll('button')].findIndex((b) => b.dataset.line === line);
  state.placed.push(line);
  renderBuild();
  focusPool(i);
  say(`Placed ${q(line)} ${nth(state.placed.length - 1)}. ${orderSoFar()}`);
}

function undo(i) {
  const [line] = state.placed.splice(i, 1);
  renderBuild();
  const undos = $('[data-order]').querySelectorAll('button');
  if (undos.length) undos[Math.min(i, undos.length - 1)].focus();
  else focusPool(0);
  say(`Took back ${q(line)}. ${orderSoFar()}`);
}

function mark(off, printed) {
  if (!printed) return h('span', { class: 'tool-mark tool-mark--off' }, h('span', { 'aria-hidden': 'true' }, '✗ '), 'Did not print');
  return off
    ? h('span', { class: 'tool-mark tool-mark--off' }, h('span', { 'aria-hidden': 'true' }, '✗ '), 'Out of place')
    : h('span', { class: 'tool-mark' }, h('span', { 'aria-hidden': 'true' }, '✓ '), 'In place');
}

function renderResult(real, r, note) {
  const s = state.s;
  const n = Math.max(real.length, state.placed.length);
  $('[data-verdict]').textContent = r.right
    ? `Right: all ${real.length} lines in order`
    : `Not quite: ${r.inOrder} of ${real.length} in order`;
  $('[data-ran]').textContent = note;
  fill($('[data-compare]'), Array.from({ length: n }, (_, i) => {
    const mine = state.placed[i];
    const off = mine != null && r.off[i];
    return h('tr', {},
      h('th', { scope: 'row', class: 'tool-compare__n' }, String(i + 1)),
      h('td', { class: off ? 'is-off' : null }, mine == null ? '' : [h('code', {}, mine), mark(off, real.includes(mine))]),
      h('td', {}, real[i] == null ? '' : h('code', {}, real[i])));
  }));
  $('[data-why]').textContent = s.why;
  fill($('[data-case]'), caseLine(cases, s.id));
  fill($('[data-source]'), 'Source: ', h('a', { href: s.source }, SOURCES[s.source] || s.source));
  $('[data-build]').hidden = true;
  $('[data-out]').hidden = false;
  $('[data-verdict]').focus();
}

async function runIt() {
  if (!state || state.done) return;
  const left = state.s.expected.length - state.placed.length;
  if (left) return say(`Place all ${state.s.expected.length} lines first: ${plural(left, 'line is', 'lines are')} left.`, true);
  const run = $('[data-run]');
  run.disabled = true;
  say('Running it in a Web Worker…');
  const got = await runSnippet(state.s.code);
  run.disabled = false;
  const s = state.s;
  const printed = got.started && !got.error && !got.timedOut && got.lines.length > 0;
  const same = printed && got.lines.length === s.expected.length && got.lines.every((line, i) => line === s.expected[i]);
  const real = printed ? got.lines : s.expected;
  let note = 'Run in a Web Worker in this browser.';
  if (!printed) note = `It could not run here (${got.error || (got.timedOut ? 'the worker did not start within 2 seconds' : 'nothing was printed')}), so this is the order recorded in Node 24, Chromium, Firefox and WebKit.`;
  else if (!same) note = 'This browser printed a different order from the one recorded in Node 24, Chromium, Firefox and WebKit, and you are scored against what it printed here.';
  const r = score(real, state.placed);
  state.done = true;
  progress[s.id] = r.right;
  save();
  renderTally();
  renderResult(real, r, note);
  say(r.right
    ? `Right: all ${real.length} lines in the order they print.`
    : [`Not quite: ${r.inOrder} of ${real.length} in order.`,
      r.misplaced.length && `Out of place: ${list(r.misplaced)}.`,
      r.unplaced.length && `It also printed ${list(r.unplaced)}.`,
      'The table shows the order it printed.'].filter(Boolean).join(' '));
}

function next(announce = true) {
  const id = nextId(BANK, topicSel.value, progress, state && state.s.id);
  show(id);
  if (announce) {
    $('[data-title]').focus();
    say(`${$('[data-title]').textContent}, ${LABEL[state.s.topic]}. ${plural(state.s.expected.length, 'line', 'lines')} to place.`);
  }
}

$('[data-pool]').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-line]');
  if (b) place(b.dataset.line);
});
$('[data-order]').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-undo]');
  if (b) undo(Number(b.dataset.undo));
});
$('[data-reset]').addEventListener('click', () => {
  if (!state.placed.length) return say('Nothing to reset: no lines placed yet.');
  state.placed = [];
  renderBuild();
  focusPool(0);
  say(`Reset. All ${state.s.expected.length} lines are back to place.`);
});
$('[data-run]').addEventListener('click', runIt);
$('[data-next]').addEventListener('click', () => next());
$('[data-again]').addEventListener('click', () => {
  show(state.s.id);
  $('[data-title]').focus();
  say(`Lines shuffled again. ${plural(state.s.expected.length, 'line', 'lines')} to place.`);
});
topicSel.addEventListener('change', () => {
  renderTally();
  state = null;
  next();
});
$('[data-clear]').addEventListener('click', () => {
  progress = {};
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {}
  renderTally();
  topicSel.focus();
  say('Cleared. This browser keeps no answers now.');
});

renderTally();
next(false);
