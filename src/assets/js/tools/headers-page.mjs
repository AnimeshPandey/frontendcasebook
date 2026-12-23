import { h, fill, caseMap, caseLine } from './shared.mjs';
import { explainHeaders, buildStrictCsp, sha256 } from './headers.mjs';

const root = document.querySelector('[data-tool="headers"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
const status = $('[data-status]');
const say = (text, bad) => {
  status.textContent = text;
  status.classList.toggle('tool-status--bad', Boolean(bad));
};

const rich = (text) => text.split('`').map((part, i) => (i % 2 ? h('code', {}, part) : part));
const sources = (list) => h('p', { class: 'tool-note' }, list.length === 1 ? 'Source: ' : 'Sources: ',
  list.map((s, i) => [i ? '; ' : '', h('a', { href: s.url }, s.label)]));

function finding(f) {
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, rich(f.title)),
    h('ul', { class: 'tool-tags' }, h('li', {}, f.level === 'fix' ? 'Fix this' : 'Worth checking'), f.items ? h('li', {}, `${nf.format(f.items.length)} ${f.items.length === 1 ? 'item' : 'items'}`) : null),
    h('p', { class: 'tool-note' }, rich(f.why)),
    h('p', { class: 'tool-note' }, h('b', {}, 'Fix: '), rich(f.fix)),
    f.items ? h('details', { class: 'tool-more' }, h('summary', {}, f.items.length === 1 ? 'Which one' : `Which ${nf.format(f.items.length)}`),
      h('ul', { class: 'tool-reqs' }, f.items.map((x) => h('li', { class: 'tool-req' }, h('code', { class: 'tool-break' }, x))))) : null,
    cases[f.id] ? caseLine(cases, f.id) : null,
    sources(f.sources));
}

const STATE = { set: 'Set', missing: 'Not sent', ignored: 'Ignored', on: 'On', off: 'Off' };
const note = (n) => [h('dt', {}, n.header), h('dd', {}, `${STATE[n.state]}. `, rich(n.text), ' ', n.sources[0] ? h('a', { href: n.sources[0].url }, 'Spec') : null)];

function render(r) {
  const fixes = r.findings.filter((f) => f.level === 'fix').length;
  const checks = r.findings.length - fixes;
  fill($('[data-facts]'),
    h('dt', {}, 'Response'), h('dd', {}, r.status ? `${r.status}${r.statusText ? ` ${r.statusText}` : ''}` : 'status not shown'),
    h('dt', {}, 'Headers read'), h('dd', {}, nf.format(r.headerCount)),
    r.earlier.length ? [h('dt', {}, 'Earlier responses'), h('dd', {}, `${r.earlier.map((s) => s || '?').join(', ')}: skipped, only the last response is checked`)] : null,
    r.skippedCount ? [h('dt', {}, 'Lines not read'), h('dd', {}, `${nf.format(r.skippedCount)}, such as `, h('code', { class: 'tool-break' }, r.skipped[0].slice(0, 120)))] : null);
  fill($('[data-findings]'), r.findings.map(finding));
  $('[data-none]').hidden = r.findings.length > 0;
  fill($('[data-notes]'), r.notes.map(note));
  $('[data-out]').hidden = false;
  const parts = [fixes && `${nf.format(fixes)} to fix`, checks && `${nf.format(checks)} worth checking`].filter(Boolean);
  return `Checked ${nf.format(r.headerCount)} ${r.headerCount === 1 ? 'header' : 'headers'}${r.status ? ` from the ${r.status} response` : ''}: ${parts.length ? parts.join(' and ') : 'nothing to fix'}.`;
}

function check(text) {
  try {
    say(render(explainHeaders(text)));
  } catch (e) {
    $('[data-out]').hidden = true;
    say(`Could not read the headers: ${e.message}`, true);
  }
}

$('[data-read]').addEventListener('click', () => check($('[data-paste]').value));
$('[data-sample]').addEventListener('click', async (e) => {
  const text = await (await fetch(e.currentTarget.dataset.sample)).text();
  $('[data-paste]').value = text;
  check(text);
});

const form = $('[data-builder]');
const policy = $('[data-policy]');
const builderStatus = $('[data-builder-status]');
async function build(announce = true) {
  const mode = form.elements.mode.value;
  const strictDynamic = form.elements.strictDynamic.checked;
  form.elements.fallbacks.disabled = !strictDynamic;
  $('[data-hash-box]').hidden = mode !== 'hash';
  const script = form.elements.script.value;
  const hashes = mode === 'hash' && script ? [await sha256(script)] : [];
  const p = buildStrictCsp({ mode, strictDynamic, fallbacks: strictDynamic && form.elements.fallbacks.checked, reportOnly: form.elements.reportOnly.checked, hashes });
  policy.textContent = `${p.name}: ${p.value}`;
  if (announce) builderStatus.textContent = `Policy updated: ${mode === 'hash' ? (hashes.length ? 'a hash of your script' : 'a hash placeholder') : 'a nonce'}${strictDynamic ? ' with strict-dynamic' : ''}${p.name.endsWith('Only') ? ', report-only' : ''}.`;
}
form.addEventListener('input', () => build());
form.addEventListener('submit', (e) => e.preventDefault());
$('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(policy.textContent);
    builderStatus.textContent = 'Copied the header.';
  } catch {
    builderStatus.textContent = 'Could not copy. Select the header text and copy it by hand.';
  }
});
build(false);
