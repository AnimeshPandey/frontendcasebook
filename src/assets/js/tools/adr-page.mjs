import { h, fill } from './shared.mjs';
import { BLANK, toMarkdown, check, fileName, fromMatrix } from './adr.mjs';
import { decode } from './matrix.mjs';

const root = document.querySelector('[data-tool="adr"]');
const $ = (s) => root.querySelector(s);
const KEY = 'casebook-adr-draft-v1';
const COLS = [['name', 'Option'], ['cost', 'Cost to adopt'], ['effect', 'Effect on the key metric'], ['risk', 'Risk'], ['reversibility', 'Reversibility']];
const MAX = 8;
const fresh = () => ({ ...structuredClone(BLANK), date: new Date().toLocaleDateString('en-CA') });
let f = fresh();
let seq = 0;
let note = '';

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && Array.isArray(saved.options)) f = { ...fresh(), ...saved };
} catch {}
const m = decode(location.hash.slice(1));
if (m) {
  f = { ...f, ...fromMatrix(m), title: f.title || fromMatrix(m).title };
  note = 'Filled the options from your matrix. ';
  history.replaceState(null, '', location.pathname);
}

function options() {
  fill($('[data-options]'), f.options.map((o, i) => {
    const id = `ao${seq++}`;
    return h('fieldset', { class: 'decide-option' }, h('legend', {}, `Option ${i + 1}`),
      h('div', { class: 'decide-grid' }, COLS.map(([k, label]) => h('div', { class: 'tool-field' },
        h('label', { for: `${id}${k}` }, label),
        h('input', { id: `${id}${k}`, type: 'text', autocomplete: 'off', value: o[k], 'data-o': i, 'data-k': k })))),
      f.options.length > 1 ? h('button', { type: 'button', class: 'btn btn--ghost', 'data-drop': i, 'aria-label': `Remove option ${i + 1}` }, 'Remove') : null);
  }));
}

function fields() {
  for (const el of root.querySelectorAll('[data-f]')) el.value = f[el.dataset.f] ?? '';
  options();
}

function out() {
  $('[data-superseded]').hidden = f.status !== 'superseded';
  $('[data-md]').textContent = toMarkdown(f);
  const gaps = check(f);
  fill($('[data-gaps]'), gaps.length ? gaps.map((g) => h('li', {}, g.text)) : h('li', {}, 'Nothing obvious is missing. Read it once more as someone who joins the team next year.'));
  $('[data-status]').textContent = `${note}${gaps.length ? `${gaps.length} ${gaps.length === 1 ? 'thing' : 'things'} a reviewer will ask about.` : 'Every section is filled in.'}`;
  note = '';
  try {
    localStorage.setItem(KEY, JSON.stringify(f));
  } catch {}
}

$('[data-form]').addEventListener('submit', (e) => e.preventDefault());
$('[data-form]').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.f) f[t.dataset.f] = t.value;
  else if (t.dataset.o != null) f.options[Number(t.dataset.o)][t.dataset.k] = t.value;
  out();
});
$('[data-form]').addEventListener('click', (e) => {
  const d = e.target.closest('[data-drop]');
  if (!d) return;
  f.options.splice(Number(d.dataset.drop), 1);
  options();
  out();
  $('[data-add]').focus();
});
$('[data-add]').addEventListener('click', () => {
  if (f.options.length >= MAX) {
    $('[data-status]').textContent = `Up to ${MAX} options. Remove one first.`;
    return;
  }
  f.options.push({ name: '', cost: '', effect: '', risk: '', reversibility: '' });
  options();
  out();
  root.querySelectorAll('[data-k="name"]')[f.options.length - 1].focus();
});
$('[data-clear]').addEventListener('click', () => {
  f = fresh();
  localStorage.removeItem(KEY);
  fields();
  note = 'Cleared the form and the saved draft. ';
  out();
  $('#adr-num').focus();
});
$('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(toMarkdown(f));
    $('[data-copied]').textContent = 'Copied the record as Markdown.';
  } catch {
    $('[data-copied]').textContent = 'Could not copy. Select the text and copy it by hand.';
  }
});
$('[data-download]').addEventListener('click', () => {
  const a = h('a', { href: URL.createObjectURL(new Blob([toMarkdown(f)], { type: 'text/markdown' })), download: fileName(f) });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 0);
});
fields();
out();
