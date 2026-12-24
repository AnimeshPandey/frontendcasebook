import { h, fill, caseMap, caseLine, size, sandbox } from './shared.mjs';
import { decodeJwt, curlToFetch, diffJson, jsonToTs, toJsx, cleanSvg, serializeSvg } from './convert.mjs';

const root = document.querySelector('[data-tool="convert"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const MAX_ROWS = 200;
const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const SAMPLES = {
  jwt: [`${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'user_42', name: 'Ana Silva', role: 'editor', iat: 1766534400, exp: 1766538000 })}.c2FtcGxlLXNpZ25hdHVyZS1ub3QtcmVhbA`],
  curl: [`curl 'https://api.example.com/v1/cart/items' \\
  -H 'accept: application/json' \\
  -H 'authorization: Bearer sample-token-not-real' \\
  -H 'content-type: application/json' \\
  -H 'cookie: session=sample; theme=dark' \\
  -H 'origin: https://shop.example.com' \\
  -H 'sec-fetch-mode: cors' \\
  --data-raw '{"sku":"MON-42","qty":2}' \\
  --compressed`],
  diff: [JSON.stringify({ id: 42, name: 'Monstera', price: 24, tags: ['plant', 'large'], stock: { count: 3 } }, null, 2), JSON.stringify({ id: 42, name: 'Monstera deliciosa', price: '24.00', tags: ['plant'], stock: { count: 3, warehouse: 'Leeds' } }, null, 2)],
  types: [JSON.stringify({ id: 42, name: 'Monstera', price: 24, tags: ['plant'], variants: [{ sku: 'M-S', size: 'small', stock: 3 }, { sku: 'M-L', size: 'large', stock: 0, preorder: true }], discount: null }, null, 2)],
  jsx: [`<form class="signup" onsubmit="send(event)">
  <label for="email">Email</label>
  <input id="email" type="email" value="ana@example.com" autocomplete="email" required>
  <label><input type="checkbox" checked> Send me the newsletter</label>
  <button class="btn" style="margin-top: 8px; font-weight: 600">Sign up</button>
</form>`],
  svg: [`<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: an icon editor -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" width="24" height="24" version="1.1" inkscape:version="1.3" onload="track()">
  <metadata>Made with an editor</metadata>
  <sodipodi:namedview id="base"/>
  <defs/>
  <path d="M12 2 L22 22 H2 Z" fill="currentColor" data-name="Layer 1"/>
</svg>`],
};

const plural = (n, one, many) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const code = (text, label) => [h('pre', { class: 'tool-code', tabindex: '0', 'aria-label': label }, text), h('div', { class: 'tool-samples' }, h('button', { type: 'button', class: 'btn btn--primary', 'data-copy': '' }, 'Copy'))];
const findings = (tool, list) => (list.length ? h('ul', { class: 'tool-why' }, list.map((f) => h('li', {}, f.text, cases[`${tool}:${f.id}`] ? caseLine(cases, `${tool}:${f.id}`) : null))) : null);
const json = (label, text) => {
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`${label} is not valid JSON (${e.message}).`);
  }
};
const short = (v) => {
  const s = v === undefined ? '' : JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 79)}…` : s;
};
const tree = (n, xml) => {
  if (n.nodeType === 1) return { type: 'element', name: xml || n.namespaceURI !== 'http://www.w3.org/1999/xhtml' ? n.tagName : n.localName, attrs: [...n.attributes].map((a) => [a.name, a.value]), children: [...(n.localName === 'template' ? n.content : n).childNodes].map((c) => tree(c, xml)).filter(Boolean) };
  if (n.nodeType === 3 || n.nodeType === 4) return { type: 'text', data: n.data };
  if (n.nodeType === 8) return { type: 'comment', data: n.data };
  return null;
};
const val = (id) => root.querySelector(`#${id}`).value;

const RUN = {
  jwt() {
    const r = decodeJwt(val('jwt-in'));
    const exp = r.times.find((t) => t.claim === 'exp');
    return {
      status: `Decoded: ${r.header.alg || 'no algorithm'}, ${exp ? `${new Date(exp.iso) < Date.now() ? 'expired' : 'expires'} ${exp.iso.replace('T', ' at ').replace(/\.\d+Z$/, ' UTC')}` : 'no expiry'}.`,
      out: [
        h('h3', { class: 'tool-section__title' }, 'Header'), code(JSON.stringify(r.header, null, 2), 'Header'),
        h('h3', { class: 'tool-section__title' }, 'Payload'), code(JSON.stringify(r.payload, null, 2), 'Payload'),
        r.times.length ? h('dl', { class: 'conv-kv' }, r.times.flatMap((t) => [h('dt', {}, t.claim), h('dd', {}, `${t.iso.replace('T', ' ').replace(/\.\d+Z$/, ' UTC')}, ${new Date(t.iso).toLocaleString()} here`)])) : null,
        findings('jwt', r.findings),
      ],
    };
  },
  curl() {
    const r = curlToFetch(val('curl-in'));
    return { status: `Wrote the fetch call${r.findings.length ? `, with ${plural(r.findings.length, 'note', 'notes')}` : ''}.`, out: [code(r.code, 'fetch call'), findings('curl', r.findings), r.ignored.length ? h('p', { class: 'tool-note' }, `Left out, as fetch has no equivalent: ${r.ignored.join(', ')}.`) : null] };
  },
  diff() {
    const [a, b] = [json('Before', val('diff-a')), json('After', val('diff-b'))];
    const list = diffJson(a, b);
    if (!list.length) return { status: 'The two are the same.', out: [] };
    const count = (k) => list.filter((d) => d.kind === k).length;
    const WHAT = { added: 'Added', removed: 'Removed', changed: 'Changed', type: 'Changed type' };
    return {
      status: `${plural(list.length, 'difference', 'differences')}: ${count('added')} added, ${count('removed')} removed, ${count('changed')} changed, ${count('type')} changed type.`,
      out: [h('div', { class: 'tool-table-wrap', role: 'region', tabindex: '0', 'aria-labelledby': 'conv-diff' },
        h('table', { class: 'tool-table' },
          h('thead', {}, h('tr', {}, ['Path', 'What', 'Before', 'After'].map((t) => h('th', { scope: 'col' }, t)))),
          h('tbody', {}, list.slice(0, MAX_ROWS).map((d) => h('tr', {}, h('th', { scope: 'row' }, h('code', {}, d.path)), h('td', {}, WHAT[d.kind]), h('td', {}, h('code', {}, short(d.before))), h('td', {}, h('code', {}, short(d.after)))))))),
      list.length > MAX_ROWS ? h('p', { class: 'tool-note' }, `Showing the first ${MAX_ROWS}.`) : null],
    };
  },
  types() {
    const ts = jsonToTs(json('The sample', val('types-in')), val('types-name').trim().replace(/[^\w$]/g, '') || 'Response');
    const n = (ts.match(/^export (interface|type) /gm) || []).length;
    return { status: `Wrote ${plural(n, 'type', 'types')}.`, out: [code(ts, 'TypeScript types'), h('p', { class: 'tool-note' }, 'These types describe one sample, and check nothing at runtime: a field the server leaves out next time is still typed as present. Validate responses where they enter the app.'), caseLine(cases, 'types:runtime')] };
  },
  jsx() {
    const doc = new DOMParser().parseFromString(`<!doctype html><body>${val('jsx-in')}`, 'text/html');
    const r = toJsx([...doc.body.childNodes].map((c) => tree(c)).filter(Boolean));
    return { status: `Converted to JSX${r.findings.length ? `, with ${plural(r.findings.length, 'note', 'notes')}` : ''}.`, out: [code(r.code, 'JSX'), findings('jsx', r.findings)] };
  },
  svg() {
    const text = val('svg-in');
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const err = doc.querySelector('parsererror');
    if (err) throw new Error(`This is not well-formed SVG: ${err.textContent.split('\n').find((l) => l.trim()) || 'the parser could not read it'}.`);
    const r = cleanSvg(tree(doc.documentElement, true));
    const out = serializeSvg(r.tree);
    const before = new Blob([text]).size;
    const after = new Blob([out]).size;
    const view = sandbox({ html: out, css: 'body { margin: 0; display: grid; place-items: center; min-height: 100vh; } svg { max-width: 90vw; max-height: 90vh; width: 96px; height: auto; }', probe: '() => true', width: 240, height: 160, title: 'Preview of the cleaned SVG' });
    view.frame.classList.add('conv-preview');
    view.done.catch(() => {});
    return {
      status: `Cleaned: ${size(before)} to ${size(after)}.`,
      out: [code(out, 'Cleaned SVG'), view.frame, r.removed.length ? h('p', { class: 'tool-note' }, `Removed ${r.removed.join('; ')}.`) : null, findings('svg', r.findings)],
    };
  },
};

function draw(tool) {
  const status = $(`[data-status="${tool}"]`);
  const inputs = [...root.querySelectorAll(`[data-in="${tool}"]`)].filter((i) => !i.hasAttribute('data-name'));
  if (inputs.some((i) => !i.value.trim())) {
    status.textContent = '';
    fill($(`[data-out="${tool}"]`));
    return;
  }
  try {
    const r = RUN[tool]();
    status.textContent = r.status;
    status.classList.remove('tool-status--bad');
    fill($(`[data-out="${tool}"]`), r.out);
  } catch (e) {
    status.textContent = e.message;
    status.classList.add('tool-status--bad');
    fill($(`[data-out="${tool}"]`));
  }
}

const timers = {};
root.addEventListener('input', (e) => {
  const tool = e.target.dataset.in;
  if (!tool) return;
  clearTimeout(timers[tool]);
  timers[tool] = setTimeout(() => draw(tool), 200);
});
root.addEventListener('click', async (e) => {
  const s = e.target.closest('[data-sample]');
  const c = e.target.closest('[data-copy]');
  if (s) {
    const tool = s.dataset.sample;
    [...root.querySelectorAll(`textarea[data-in="${tool}"]`)].forEach((t, i) => (t.value = SAMPLES[tool][i]));
    draw(tool);
  } else if (c) {
    const pre = c.parentElement.previousElementSibling;
    const note = c.closest('.conv').querySelector('[data-status]');
    try {
      await navigator.clipboard.writeText(pre.textContent);
      note.textContent = `Copied the ${pre.getAttribute('aria-label')}.`;
    } catch {
      note.textContent = 'Could not copy. Select the text and copy it by hand.';
    }
  }
});
