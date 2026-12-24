import { h, fill } from './shared.mjs';
import { fromBook, ranking, flips, encode, decode, markdown } from './matrix.mjs';

const root = document.querySelector('[data-tool="rendering"]');
const $ = (s) => root.querySelector(s);
const book = () => fromBook(JSON.parse($('[data-book]').textContent));
const MAX_OPTIONS = 6;
const MAX_CRITERIA = 7;
const two = (n) => n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let m = decode(location.hash.slice(1)) || book();
let seq = 0;

const say = (text) => {
  $('[data-status]').textContent = text;
};

function weights() {
  fill($('[data-weights]'), m.criteria.map((c, i) => {
    const id = `dc${seq++}`;
    return h('div', { class: 'decide-item' },
      h('div', { class: 'tool-field' }, h('label', { for: `${id}n` }, 'Criterion'), h('input', { id: `${id}n`, type: 'text', value: c.name, autocomplete: 'off', 'data-c': i, 'data-k': 'name' })),
      h('div', { class: 'tool-field tool-field--num' }, h('label', { for: `${id}w` }, 'Weight'), h('input', { id: `${id}w`, type: 'number', inputmode: 'decimal', min: '0', step: '0.05', value: String(c.weight), 'data-c': i, 'data-k': 'weight' })),
      m.criteria.length > 2 ? h('button', { type: 'button', class: 'btn btn--ghost', 'data-drop-c': i, 'aria-label': `Remove ${c.name}` }, 'Remove') : null);
  }));
}

function options() {
  fill($('[data-options]'), m.options.map((o, i) => {
    const id = `do${seq++}`;
    return h('fieldset', { class: 'decide-option' }, h('legend', {}, `Option ${i + 1}`),
      h('div', { class: 'tool-field' }, h('label', { for: `${id}n` }, 'Name'), h('input', { id: `${id}n`, type: 'text', value: o.name, autocomplete: 'off', 'data-o': i, 'data-k': 'name' })),
      h('div', { class: 'decide-grid' }, m.criteria.map((c, j) => h('div', { class: 'tool-field' },
        h('label', { for: `${id}s${j}`, 'data-score-label': j }, `${c.name}: score`),
        h('select', { id: `${id}s${j}`, 'data-o': i, 'data-s': j }, [1, 2, 3, 4, 5].map((v) => h('option', { value: String(v), selected: o.scores[j] === v }, String(v))))))),
      m.options.length > 2 ? h('button', { type: 'button', class: 'btn btn--ghost', 'data-drop-o': i, 'aria-label': `Remove ${o.name}` }, 'Remove') : null);
  }));
}

function results() {
  const rank = ranking(m);
  fill($('[data-rank]'), rank.map((r, i) => h('li', {}, h('b', {}, `${i + 1}. ${r.name}`), h('span', {}, two(r.total)), h('span', { class: 'decide-bar', 'aria-hidden': 'true' }, h('span', { style: `width: ${(r.total / 5) * 100}%` })))));
  const f = flips(m).slice(0, 3);
  fill($('[data-flips]'), f.length
    ? f.map((x) => h('li', {}, `${x.change > 0 ? 'Raise' : 'Lower'} ${x.criterion} from ${two(x.weight - x.change)} to ${two(x.weight)} (${x.change > 0 ? '+' : ''}${x.change.toFixed(3)}), and ${x.to} comes first.`))
    : h('li', {}, rank.length > 1 ? `No change to one weight puts another option ahead of ${rank[0].name}.` : 'Add a second option to compare.'));
  $('[data-md]').textContent = markdown(m);
  history.replaceState(null, '', `#${encode(m)}`);
  $('[data-adr]').hash = encode(m);
  const close = f[0] && Math.abs(f[0].change) < 0.05;
  say(`${rank[0].name} comes first with ${two(rank[0].total)}${close ? `, but a ${Math.abs(f[0].change).toFixed(3)} change in ${f[0].criterion} would change that` : ''}.`);
}

function all() {
  weights();
  options();
  results();
}

$('[data-form]').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.c != null) {
    const c = m.criteria[Number(t.dataset.c)];
    if (t.dataset.k === 'name') {
      c.name = t.value;
      root.querySelectorAll(`[data-score-label="${t.dataset.c}"]`).forEach((l) => (l.textContent = `${t.value}: score`));
    } else c.weight = Math.max(0, Number(t.value) || 0);
  } else if (t.dataset.o != null) {
    const o = m.options[Number(t.dataset.o)];
    if (t.dataset.k === 'name') o.name = t.value;
    else o.scores[Number(t.dataset.s)] = Number(t.value);
  }
  results();
});
$('[data-form]').addEventListener('submit', (e) => e.preventDefault());
$('[data-form]').addEventListener('click', (e) => {
  const dc = e.target.closest('[data-drop-c]');
  const dO = e.target.closest('[data-drop-o]');
  if (dc) {
    const i = Number(dc.dataset.dropC);
    m.criteria.splice(i, 1);
    m.options.forEach((o) => o.scores.splice(i, 1));
    all();
    $('[data-add-criterion]').focus();
  } else if (dO) {
    m.options.splice(Number(dO.dataset.dropO), 1);
    all();
    $('[data-add-option]').focus();
  }
});
$('[data-add-criterion]').addEventListener('click', () => {
  if (m.criteria.length >= MAX_CRITERIA) return say(`Up to ${MAX_CRITERIA} criteria. Remove one first.`);
  m.criteria.push({ name: `criterion ${m.criteria.length + 1}`, weight: 0.1 });
  m.options.forEach((o) => o.scores.push(3));
  all();
  root.querySelectorAll('[data-c][data-k="name"]')[m.criteria.length - 1].focus();
});
$('[data-add-option]').addEventListener('click', () => {
  if (m.options.length >= MAX_OPTIONS) return say(`Up to ${MAX_OPTIONS} options. Remove one first.`);
  m.options.push({ name: `option ${m.options.length + 1}`, scores: m.criteria.map(() => 3) });
  all();
  root.querySelectorAll('[data-o][data-k="name"]')[m.options.length - 1].focus();
});
$('[data-reset]').addEventListener('click', () => {
  m = book();
  all();
});
const copy = async (text, done) => {
  try {
    await navigator.clipboard.writeText(text);
    $('[data-copied]').textContent = done;
  } catch {
    $('[data-copied]').textContent = 'Could not copy. Select the text and copy it by hand.';
  }
};
$('[data-copy]').addEventListener('click', () => copy(markdown(m), 'Copied the table as Markdown.'));
$('[data-link]').addEventListener('click', () => copy(location.href, 'Copied a link to this matrix.'));
all();
