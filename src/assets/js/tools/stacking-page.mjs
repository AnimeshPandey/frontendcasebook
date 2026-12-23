import { h, fill, caseMap, caseLine, sandbox } from './shared.mjs';
import { probe, explainStacking } from './stacking.mjs';

const root = document.querySelector('[data-tool="stacking"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const status = $('[data-status]');
const code = (t) => h('code', { class: 'tool-break' }, t);
const MAX = 400;

function sentence(r, A, B) {
  const v = r.verdict;
  const a = code(A);
  const b = code(B);
  if (!v) return [h('p', {}, 'Name two elements above to see which one wins and why.')];
  if (v.inside) {
    const [outer, inner] = v.inside === 'a' ? [a, b] : [b, a];
    return [h('p', {}, inner, ' is inside ', outer, ', so it paints over ', outer.cloneNode(true), '\'s own background and border.')];
  }
  if (v.topLayer) {
    return [
      h('p', {}, v.top === 'a' ? a : b, ' paints on top: ', code(v.topLayer), ' is in the top layer, as a modal dialog or an open popover. The top layer paints above every stacking context, whatever their z-index.'),
      caseLine(cases, 'top-layer'),
    ];
  }
  const side = (x, el) =>
    x.self
      ? h('li', {}, el, ' takes part itself, with ', x.text, '.')
      : h('li', {}, el, ' is inside ', code(x.label), ', which is a stacking context. So ', code(x.label), ' takes part in its place, with ', x.text, '. Any z-index inside ', code(x.label), ' only orders things within it.');
  const winner = v.top === 'a' ? a.cloneNode(true) : b.cloneNode(true);
  const out = [
    h('p', {}, v.top === 'a' ? [a, ' is already on top of ', b, '.'] : [a, ' paints below ', b, '.']),
    h('p', {}, 'They are compared inside the stacking context of ', code(v.context.label), ':'),
    h('ul', { class: 'tool-why' }, side(v.a, a.cloneNode(true)), side(v.b, b.cloneNode(true))),
    h('p', {}, v.tie ? ['They rank the same, so the one later in the page wins: ', winner, '.'] : ['The higher one wins: ', winner, '.']),
  ];
  if (v.top === 'b') {
    const trap = v.a.self ? null : r.tree.find((n) => n.i === v.a.i);
    out.push(
      h('p', {}, 'To bring ', a.cloneNode(true), ' up: ',
        trap
          ? ['remove what makes ', code(trap.label), ' a stacking context (', trap.reasons.join('; '), '), raise ', code(trap.label), ' itself above ', b.cloneNode(true), ', or render ', a.cloneNode(true), ' outside it, at the end of body or in the top layer with the popover attribute.']
          : ['give it a z-index above ', b.cloneNode(true), '\'s in this context, with a position other than static.']),
      caseLine(cases, trap ? 'trapped' : 'z-index'),
    );
  }
  const seen = { a: [a.cloneNode(true), ' on top'], b: [b.cloneNode(true), ' on top'] }[r.hit];
  if (r.hit === 'apart') out.push(h('p', { class: 'tool-note' }, 'They do not overlap in this preview, so neither covers the other here.'));
  else if (seen && r.hit === v.top) out.push(h('p', { class: 'tool-note' }, 'The preview agrees: where they overlap, the browser draws ', seen, '.'));
  else if (seen) out.push(h('p', { class: 'tool-note' }, 'The browser draws ', seen, ' where they overlap, which differs from this explanation. Trust the browser; this case is outside what the explainer models.'));
  return out;
}

function tree(r, A, B) {
  const kids = new Map();
  const shown = r.tree.slice(0, MAX);
  for (const n of shown) kids.set(n.context, [...(kids.get(n.context) || []), n]);
  const item = (n) =>
    h('li', {},
      h('p', { class: 'tool-sc' },
        code(n.label),
        n.i === r.a.index ? h('span', { class: 'tool-tag' }, 'should be on top') : null,
        n.i === r.b.index ? h('span', { class: 'tool-tag' }, 'covers it') : null,
        ' ',
        n.own ? `z-index: ${n.z}` : 'no stacking context of its own'),
      n.own ? h('p', { class: 'tool-note' }, 'Because of ', n.reasons.join('; '), '.') : null,
      kids.has(n.i) ? h('ul', { class: 'tool-tree' }, kids.get(n.i).map(item)) : null);
  return [
    h('ul', { class: 'tool-tree tool-tree--root' }, (kids.get(-1) || []).map(item)),
    r.tree.length > MAX ? h('p', { class: 'tool-note' }, `Showing the first ${MAX} of ${r.tree.length.toLocaleString('en-GB')}.`) : null,
  ];
}

async function go() {
  const html = $('[data-html]').value;
  const css = $('[data-css]').value;
  if (!html.trim()) {
    status.textContent = 'Paste some HTML first.';
    $('[data-html]').focus();
    return;
  }
  const A = $('[data-a]').value.trim();
  const B = $('[data-b]').value.trim();
  status.textContent = 'Rendering in the sandbox…';
  const { frame, done } = sandbox({ html, css, probe, arg: { a: A, b: B }, title: 'Preview of your code' });
  fill($('[data-preview]'), frame);
  $('[data-out]').hidden = false;
  try {
    const raw = await done;
    const err = raw.a.error || raw.b.error;
    if (err) throw new Error(`${err}.`);
    const r = explainStacking(raw);
    fill($('[data-verdict]'), sentence(r, A, B));
    fill($('[data-tree]'), tree(r, A, B));
    const n = r.tree.filter((x) => x.own).length;
    status.textContent = `Found ${n.toLocaleString('en-GB')} ${n === 1 ? 'stacking context' : 'stacking contexts'}.`;
  } catch (e) {
    fill($('[data-verdict]'));
    fill($('[data-tree]'));
    status.textContent = `Could not explain it: ${e.message}`;
  }
}

$('[data-go]').addEventListener('click', go);
$('[data-sample]').addEventListener('click', async (e) => {
  const [html, css] = await Promise.all([fetch(e.currentTarget.dataset.htmlUrl), fetch(e.currentTarget.dataset.cssUrl)].map((p) => p.then((r) => r.text())));
  $('[data-html]').value = html;
  $('[data-css]').value = css;
  $('[data-a]').value = '#menu';
  $('[data-b]').value = '#card';
  go();
});
