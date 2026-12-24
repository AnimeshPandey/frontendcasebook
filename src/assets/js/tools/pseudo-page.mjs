import { h, fill, caseMap, caseLine } from './shared.mjs';
import { parse, check, pseudo, readStrings, writeStrings, examples, format, ORDER } from './icu.mjs';

const root = document.querySelector('[data-tool="pseudo"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
const brk = (text) => h('span', { class: 'tool-break' }, text);
const MAX = 30;
let out = { text: '', name: 'pseudo.json' };

const status = (text, bad) => {
  $('[data-status]').textContent = text;
  $('[data-status]').classList.toggle('tool-status--bad', Boolean(bad));
};

const COPY = {
  'parse-error': (items) => ({ title: `${plural(items.length, 'message does', 'messages do')} not parse`, why: 'A broken message shows its raw braces to users, or makes the formatter throw, depending on the library.', fix: 'Close each { it opens, and quote a literal brace as \'{\'.', list: items.map((i) => `${i.key}: ${i.error}`) }),
  'missing-other': (items) => ({ title: `${plural(items.length, 'plural has', 'plurals have')} no other form`, why: 'ICU requires other in every plural and selectordinal: it is what any number with no form of its own uses.', fix: 'Add an other form.', list: items.map((i) => `${i.key} (${i.arg})`) }),
  'missing-category': (items, loc) => ({ title: `${plural(items.length, 'plural leaves', 'plurals leave')} out forms ${loc} needs`, why: `Those numbers fall back to other, so the sentence reads wrong in ${loc}.`, fix: 'Add each missing form, and ask a translator for the words.', list: items.map((i) => `${i.key} (${i.arg}): add ${i.missing.join(', ')}`) }),
  'select-other': (items) => ({ title: `${plural(items.length, 'select has', 'selects have')} no other option`, why: 'ICU requires other in a select, for any value the message does not list.', fix: 'Add an other option.', list: items.map((i) => `${i.key} (${i.arg})`) }),
  'unused-category': (items, loc) => ({ title: `${plural(items.length, 'plural has', 'plurals have')} forms ${loc} never uses`, why: 'No number picks these forms in this language. Often the file was copied from another language.', fix: 'Remove them, or check the file\'s language is right.', list: items.map((i) => `${i.key} (${i.arg}): ${i.unused.join(', ')}`) }),
};

function sampleValues(ast) {
  const v = {};
  const walk = (list) => list.forEach((n) => {
    if (n.type === 'plural' || n.type === 'selectordinal' || n.format === 'number') v[n.name] = 2;
    else if (n.type === 'select') v[n.name] = Object.keys(n.options)[0];
    else if (n.type === 'arg' && !(n.name in v)) v[n.name] = 'Zoë';
    if (n.options) Object.values(n.options).forEach(walk);
  });
  walk(ast);
  return v;
}

function go() {
  const raw = $('[data-text]').value;
  let read;
  let loc;
  try {
    read = readStrings(raw);
    [loc] = Intl.getCanonicalLocales($('[data-locale]').value.trim() || 'en');
    new Intl.PluralRules(loc);
  } catch (e) {
    $('[data-out]').hidden = true;
    status(e instanceof RangeError ? `"${$('[data-locale]').value}" is not a language tag. Try en, pl or pt-BR.` : e.message, true);
    return;
  }
  const mode = $('[data-mode]').value;
  const factor = Number($('[data-growth]').value) || undefined;
  const lang = new Intl.DisplayNames(['en'], { type: 'language' }).of(loc) || loc;
  const found = Object.fromEntries(ORDER.map((id) => [id, []]));
  const pseudoMap = new Map();
  const tables = [];
  const preview = [];
  let plurals = 0;
  for (const [key, text] of read.entries) {
    let ast;
    try {
      ast = parse(text);
    } catch (e) {
      found['parse-error'].push({ key, error: e.message });
      continue;
    }
    for (const f of check(ast, loc)) found[f.id].push({ key, ...f });
    const p = pseudo(ast, { mode, factor });
    pseudoMap.set(key, p);
    if (preview.length < MAX) preview.push([key, format(parse(p), sampleValues(ast), loc)]);
    const ex = examples(ast, loc);
    if (ex) {
      plurals++;
      if (tables.length < 20) tables.push([key, ex]);
    }
  }
  const findings = ORDER.filter((id) => found[id].length);
  fill($('[data-facts]'),
    h('dt', {}, 'Messages'), h('dd', {}, nf.format(read.entries.length)),
    h('dt', {}, 'With a plural'), h('dd', {}, nf.format(plurals)),
    h('dt', {}, 'Checked against'), h('dd', {}, `${lang} (${loc}): ${new Intl.PluralRules(loc).resolvedOptions().pluralCategories.join(', ')}`));
  fill($('[data-findings]'), findings.map((id) => {
    const c = COPY[id](found[id], lang);
    return h('li', { class: 'tool-finding' }, h('h3', { class: 'tool-finding__title' }, c.title), h('p', { class: 'tool-note' }, c.why), h('p', { class: 'tool-note' }, h('b', {}, 'Fix: '), c.fix), caseLine(cases, id),
      h('details', { class: 'tool-more' }, h('summary', {}, 'Which ones'), h('ul', { class: 'tool-why' }, c.list.map((x) => h('li', {}, brk(x))))));
  }));
  $('[data-none]').hidden = findings.length > 0;
  fill($('[data-plurals]'), tables.length
    ? [...tables.map(([key, rows], i) => h('div', { class: 'tool-table-wrap', role: 'region', tabindex: '0', 'aria-labelledby': `pseudo-t${i}` },
      h('table', { class: 'tool-table' }, h('caption', { class: 'tool-note', id: `pseudo-t${i}` }, brk(key)),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'tool-num' }, 'Number'), h('th', { scope: 'col' }, 'Form'), h('th', { scope: 'col' }, 'Reads'))),
        h('tbody', {}, rows.map((r) => h('tr', {}, h('th', { scope: 'row', class: 'tool-num' }, new Intl.NumberFormat(loc).format(r.n)), h('td', {}, r.fallback ? `${r.category}, so other` : r.category), h('td', {}, brk(r.text)))))))),
      caseLine(cases, 'missing-category')]
    : h('p', { class: 'tool-note' }, 'No plural in these messages.'));
  out = { text: writeStrings(read, pseudoMap), name: read.kind === 'json' ? `${mode}.json` : read.kind === 'lines' ? `${mode}.properties` : `${mode}.txt` };
  $('[data-pseudo]').textContent = out.text;
  const list = $('[data-preview]');
  list.dir = mode === 'ar-XB' ? 'rtl' : 'ltr';
  fill(list, preview.map(([k, t]) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-note' }, brk(k)), h('p', { class: 'tool-req__line' }, brk(t)))));
  fill($('[data-copied]'));
  $('[data-out]').hidden = false;
  status(`Read ${plural(read.entries.length, 'message', 'messages')}: ${findings.length ? plural(findings.reduce((n, id) => n + found[id].length, 0), 'problem', 'problems') : 'no problems'}.`);
}

$('[data-go]').addEventListener('click', go);
for (const b of root.querySelectorAll('[data-sample]')) {
  b.addEventListener('click', async () => {
    const res = await fetch(b.dataset.sample);
    $('[data-text]').value = await res.text();
    $('[data-locale]').value = b.dataset.localeOf;
    go();
  });
}
$('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(out.text);
    $('[data-copied]').textContent = 'Copied the pseudo-locale.';
  } catch {
    $('[data-copied]').textContent = 'Could not copy. Use Download instead.';
  }
});
$('[data-download]').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([out.text], { type: 'text/plain' }));
  const a = h('a', { href: url, download: out.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  $('[data-copied]').textContent = `Downloaded ${out.name}.`;
});
