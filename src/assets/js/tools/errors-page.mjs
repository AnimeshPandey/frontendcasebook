import { h, fill } from './shared.mjs';
import { prepare, lookup, MAX_LINES } from './errors.mjs';

const root = document.querySelector('[data-tool="errors"]');
const $ = (s) => root.querySelector(s);
const data = prepare(JSON.parse($('[data-messages]').textContent));
const nf = new Intl.NumberFormat('en-GB');
const status = $('[data-status]');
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
    : `No case explains this message yet. Search the list below for words from it.${cut}`;
});

const shared = new URLSearchParams(location.search);
const sharedText = ['title', 'text', 'url'].map((k) => shared.get(k)).filter(Boolean).join('\n');
if (sharedText) {
  // The shared text may hold private names, so it leaves the address bar.
  history.replaceState(null, '', location.pathname);
  $('[data-paste]').value = sharedText;
  $('[data-find]').click();
}
