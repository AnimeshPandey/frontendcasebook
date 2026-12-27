import { h, fill } from './shared.mjs';
import { prepare, lookup, MAX_LINES } from './errors.mjs';
import { createSearch } from '../casebook-search.mjs';

const root = document.querySelector('[data-tool="errors"]');
const $ = (s) => root.querySelector(s);
const data = prepare(JSON.parse($('[data-messages]').textContent));
const nf = new Intl.NumberFormat('en-GB');
const status = $('[data-status]');
const search = createSearch((url) => fetch(url));
const HOW = {
  message: (r) => `${r.browser} prints this message.`,
  symptom: () => 'The case quotes this message.',
  signature: (r) => `Matched only on the words "${r.template}", so check the case fits.`,
  partial: (r) => `Your text is part of a message ${r.browser} prints.`,
};

function result(r) {
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, h('a', { href: r.url }, r.title)),
    h('p', { class: 'tool-note' }, HOW[r.tier](r), r.count > 1 ? ` ${nf.format(r.count)} lines matched.` : ''),
    h('pre', { class: 'tool-code' }, r.tier === 'partial' ? r.template : r.example),
    r.tier === 'message' ? h('p', { class: 'tool-note' }, 'The message as written in the browser source, with {} where it fills in names: ', h('code', { class: 'tool-break' }, r.template), ' Source: ', h('a', { href: r.sourceUrl }, r.source)) : null,
    r.tier === 'symptom' && r.source ? h('p', { class: 'tool-note' }, `Source: ${r.source}.`) : null);
}

$('[data-find]').addEventListener('click', () => {
  const text = $('[data-paste]').value;
  if (!text.trim()) {
    fill($('[data-results]'));
    status.textContent = 'Paste an error message into the box first.';
    return;
  }
  const r = lookup(text, data);
  fill($('[data-results]'), r.results.map(result));
  const cut = r.truncated ? ` Only the first ${nf.format(MAX_LINES)} lines were checked.` : '';
  status.textContent = r.results.length
    ? `${nf.format(r.results.length)} ${r.results.length === 1 ? 'match' : 'matches'}${r.lines > 1 ? ` in ${nf.format(r.lines)} lines` : ''}.${cut}`
    : `No case explains this message yet.${cut}`;
  if (!r.results.length) guess(text, cut);
});

// No exact message: offer the closest cases, and say they are guesses.
async function guess(text, cut) {
  const found = await search.find(text, { limit: 40 });
  if ($('[data-paste]').value !== text) return;
  const cases = found.results.filter((x) => x.doc.type === 'case' && x.doc.url).slice(0, 3);
  if (!cases.length) return;
  status.textContent = `No case explains this message yet. The closest, as a guess:${cut}`;
  fill($('[data-results]'), cases.map((x) => h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, h('a', { href: x.doc.url }, x.doc.title)),
    x.symptom ? h('p', { class: 'tool-note' }, x.symptom) : null)));
}

// The list below narrows as you type, with the same words and synonyms as the site search.
const filter = document.querySelector('[data-filter]');
const box = filter.querySelector('input');
const said = filter.querySelector('[data-filter-status]');
const rows = [...document.querySelectorAll('.errors__track + .checked__list .checked__row')];
filter.hidden = false;
let timer;
let latest = 0;
async function narrow() {
  const mine = ++latest;
  const query = box.value.trim();
  const found = query ? await search.find(query, { limit: 400 }) : null;
  if (mine !== latest) return;
  const want = found && new Set(found.results.filter((x) => x.doc.type === 'case').slice(0, 30).map((x) => x.doc.url));
  let shown = 0;
  for (const row of rows) {
    row.hidden = Boolean(want) && !want.has(row.querySelector('.checked__note a').getAttribute('href'));
    if (!row.hidden) shown++;
  }
  for (const heading of document.querySelectorAll('.errors__track')) {
    heading.hidden = !heading.nextElementSibling.querySelector('.checked__row:not([hidden])');
    heading.nextElementSibling.hidden = heading.hidden;
  }
  document.querySelector('.errors__jump').hidden = Boolean(query);
  said.textContent = !query ? '' : shown ? `${nf.format(shown)} ${shown === 1 ? 'entry' : 'entries'} shown` : 'Nothing in the list matches. Try fewer or other words.';
}
box.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(narrow, 120);
});

const shared = new URLSearchParams(location.search);
const sharedText = ['title', 'text', 'url'].map((k) => shared.get(k)).filter(Boolean).join('\n');
if (sharedText) {
  // The shared text may hold private names, so it leaves the address bar.
  history.replaceState(null, '', location.pathname);
  $('[data-paste]').value = sharedText;
  $('[data-find]').click();
}
