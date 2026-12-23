import { h, fill, intake, run, caseMap, caseLine, size } from './shared.mjs';

const root = document.querySelector('[data-tool="har"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
const COPY = {
  sensitive: ['Requests that carry cookies or credentials', 'Cookie, Set-Cookie and Authorization headers hold sessions. Anyone with this file can use them until they expire, so strip them before you share it.'],
  'url-key': ['Keys and tokens in request URLs', 'Anything the browser sends can be read in DevTools by whoever uses the page, and URLs also end up in server logs, history and Referer headers.'],
  'chunk-404': ['JavaScript files that returned 404', 'Often a lazy-loaded chunk from an older build that a deploy deleted while a tab still pointed at it.'],
  failed: ['Other failed requests', 'Responses with a 4xx or 5xx status.'],
  cache: ['Hashed files without a long cache lifetime', 'A file whose name changes with its content can be cached for a year. Without that, repeat visits fetch or revalidate it again.'],
  validators: ['Static files with no cache lifetime and no validator', 'With no max-age, ETag or Last-Modified, the browser cannot ask whether its copy is still good, so it downloads the file again.'],
  uncompressed: ['Text sent without compression', 'Text over 1.4 KB with no Content-Encoding. gzip or Brotli usually shrink text to a fraction of its size. Dev servers often skip compression, so check a production HAR.'],
  'big-js': ['JavaScript files over 200 KB transferred', 'Bigger than the whole-page budget the bundle budgets case uses. Every byte is downloaded, parsed and compiled before it runs.'],
  'third-party-js': ['Scripts from other origins', 'Each runs with your page\'s full access and competes with your code for the main thread.'],
  preflight: ['CORS preflights', 'An OPTIONS request sent before the real one: an extra round trip whenever the browser has no cached answer.'],
  duplicate: ['The same request sent more than once', 'The same method and URL requested again in this capture. Sometimes deliberate; often two components fetching the same data.'],
  slow: ['Slow server responses', 'More than 600 ms between sending the request and the first byte back, the threshold Lighthouse\'s server response time audit uses.'],
};
let input = null;
let inputName = '';

function example(x) {
  return h('li', { class: 'tool-req' },
    h('p', { class: 'tool-req__line' }, h('b', {}, `${x.method} ${x.status}`), ' ', h('span', { class: 'tool-break' }, x.url)),
    h('p', { class: 'tool-note' }, size(x.size), x.note ? `. ${x.note}` : ''));
}

function finding(f) {
  const [title, why] = COPY[f.id];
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
