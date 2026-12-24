import { h, fill, caseMap, caseLine } from './shared.mjs';
import { TRAITS, NOTES, EXAMPLE, classify, markdown } from './state.mjs';

const root = document.querySelector('[data-tool="state"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const MAX = 30;
const copyOf = (list) => list.map(([name, traits]) => [name, { ...traits }]);
let rows = copyOf(EXAMPLE);
let seq = 0;

function result(i) {
  const r = classify(rows[i][1]);
  return [
    h('p', { class: 'tool-finding__title' }, `${r.kind}: ${r.owner}`),
    ...r.also.map((t) => h('p', { class: 'tool-note' }, NOTES[t])),
    caseLine(cases, r.kind),
  ];
}

function summary() {
  const counts = {};
  for (const [, t] of rows) counts[classify(t).kind] = (counts[classify(t).kind] || 0) + 1;
  $('[data-status]').textContent = rows.length
    ? `${rows.length} ${rows.length === 1 ? 'piece' : 'pieces'} of state: ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ')}.`
    : 'No state yet. Add a piece to sort it.';
  $('[data-md]').textContent = markdown(rows);
}

function draw() {
  fill($('[data-list]'), rows.map(([name, traits], i) => {
    const id = `st${seq++}`;
    return h('fieldset', { class: 'decide-option', 'data-row': i },
      h('legend', {}, `State ${i + 1}`),
      h('div', { class: 'tool-field' }, h('label', { for: `${id}n` }, 'What is it?'), h('input', { id: `${id}n`, type: 'text', value: name, autocomplete: 'off', 'data-name': i })),
      h('ul', { class: 'decide-q', role: 'list' }, TRAITS.map(([t, q]) => h('li', {}, h('label', { class: 'tool-check' }, h('input', { type: 'checkbox', checked: !!traits[t], 'data-trait': t, 'data-i': i }), ` ${q}`)))),
      h('div', { class: 'decide-result', 'data-result': i }, result(i)),
      h('button', { type: 'button', class: 'btn btn--ghost', 'data-drop': i, 'aria-label': `Remove ${name || `state ${i + 1}`}` }, 'Remove'));
  }));
  summary();
}

$('[data-form]').addEventListener('submit', (e) => e.preventDefault());
$('[data-form]').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.name != null) rows[Number(t.dataset.name)][0] = t.value;
  else if (t.dataset.trait) {
    const i = Number(t.dataset.i);
    rows[i][1][t.dataset.trait] = t.checked;
    fill(root.querySelector(`[data-result="${i}"]`), result(i));
  }
  summary();
});
$('[data-form]').addEventListener('click', (e) => {
  const d = e.target.closest('[data-drop]');
  if (!d) return;
  rows.splice(Number(d.dataset.drop), 1);
  draw();
  $('[data-add]').focus();
});
$('[data-add]').addEventListener('click', () => {
  if (rows.length >= MAX) {
    $('[data-status]').textContent = `Up to ${MAX} pieces. Remove one first.`;
    return;
  }
  rows.push(['', {}]);
  draw();
  root.querySelectorAll('[data-name]')[rows.length - 1].focus();
});
$('[data-clear]').addEventListener('click', () => {
  rows = [['', {}]];
  draw();
  root.querySelector('[data-name]').focus();
});
$('[data-reset]').addEventListener('click', () => {
  rows = copyOf(EXAMPLE);
  draw();
});
$('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(markdown(rows));
    $('[data-copied]').textContent = 'Copied the table as Markdown.';
  } catch {
    $('[data-copied]').textContent = 'Could not copy. Select the text and copy it by hand.';
  }
});
draw();
