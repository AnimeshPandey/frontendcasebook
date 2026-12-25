import { h, fill, intake, run, caseMap, caseLine, size } from './shared.mjs';
import { TEXT } from './har.mjs';

const root = document.querySelector('[data-tool="har"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
let input = null;
let inputName = '';

function example(x) {
  return h('li', { class: 'tool-req' },
    h('p', { class: 'tool-req__line' }, h('b', {}, `${x.method} ${x.status}`), ' ', h('span', { class: 'tool-break' }, x.url)),
    h('p', { class: 'tool-note' }, size(x.size), x.note ? `. ${x.note}` : ''));
}

function finding(f) {
  const [title, why] = TEXT[f.id];
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, title),
    h('ul', { class: 'tool-tags' }, h('li', {}, `${nf.format(f.count)} ${f.count === 1 ? 'request' : 'requests'}`)),
    h('p', { class: 'tool-note' }, why),
    cases[f.id] ? caseLine(cases, f.id) : null,
    h('details', { class: 'tool-more' },
      h('summary', {}, f.examples.length < f.count ? `The first ${f.examples.length}` : f.count === 1 ? 'The request' : `The ${nf.format(f.count)} requests`),
      h('ul', { class: 'tool-reqs' }, f.examples.map(example))));
}

function render(r) {
  fill($('[data-facts]'),
    h('dt', {}, 'Site'), h('dd', {}, r.site || 'unknown'),
    h('dt', {}, 'Requests'), h('dd', {}, nf.format(r.requests), r.origins > 1 ? ` to ${nf.format(r.origins)} origins` : ''),
    h('dt', {}, 'Transferred'), h('dd', {}, size(r.bytes)),
    r.span != null ? [h('dt', {}, 'Over'), h('dd', {}, r.span < 1000 ? `${Math.round(r.span)} ms` : `${(r.span / 1000).toFixed(1)} s`)] : null,
    r.creator ? [h('dt', {}, 'Recorded by'), h('dd', {}, r.creator)] : null);
  fill($('[data-findings]'), r.findings.map(finding));
  fill($('[data-strip-status]'));
  $('[data-out]').hidden = false;
  const faults = r.findings.filter((f) => f.id !== 'sensitive').length;
  return `Read the HAR: ${nf.format(r.requests)} ${r.requests === 1 ? 'request' : 'requests'}, ${faults ? `${nf.format(faults)} ${faults === 1 ? 'kind' : 'kinds'} of fault found` : 'no faults found'}.`;
}

$('[data-strip]').addEventListener('click', async () => {
  const status = $('[data-strip-status]');
  status.textContent = 'Removing secrets…';
  try {
    const { text, counts: n } = await run('harStrip', { data: input, options: { dropResponseBodies: $('[data-drop-responses]').checked, dropRequestBodies: $('[data-drop-requests]').checked } });
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = h('a', { href: url, download: `${inputName.replace(/\.(har|json)$/i, '') || 'capture'}.redacted.har` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    const parts = [[n.header, 'header value', 'header values'], [n.cookie, 'cookie', 'cookies'], [n.query, 'URL value', 'URL values'], [n.body, 'body field', 'body fields'], [n.jwt, 'JWT', 'JWTs'], [n.responseBodies, 'response body', 'response bodies'], [n.requestBodies, 'request body', 'request bodies']]
      .filter(([c]) => c).map(([c, one, many]) => `${nf.format(c)} ${c === 1 ? one : many}`);
    status.textContent = `Downloaded. Removed ${parts.length ? parts.join(', ') : 'nothing: no secrets found'}. Open the copy and check it before you share it.`;
  } catch (e) {
    status.textContent = `Could not make the copy: ${e.message}`;
  }
});

intake(root, async (data, name) => {
  input = data;
  inputName = name.startsWith('the ') ? 'shop.har' : name;
  return render(await run('har', data));
});
