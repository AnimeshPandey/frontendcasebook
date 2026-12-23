import { h, fill, caseMap, caseLine, sandbox } from './shared.mjs';
import { probe, splitList, explainCascade, format } from './cascade.mjs';

const root = document.querySelector('[data-tool="cascade"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const status = $('[data-status]');
const code = (t) => h('code', { class: 'tool-break' }, t);
const src = (href, text) => h('a', { href }, text);
const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
let last = null;

const SPEC = {
  sort: 'https://www.w3.org/TR/css-cascade-5/#cascade-sort',
  layers: 'https://www.w3.org/TR/css-cascade-5/#layer-ordering',
  important: 'https://www.w3.org/TR/css-cascade-5/#importance',
  specificity: 'https://www.w3.org/TR/selectors-4/#specificity-rules',
  nesting: 'https://www.w3.org/TR/css-nesting-1/#nest-selector',
  logical: 'https://www.w3.org/TR/css-logical-1/#box',
};
const RULE = {
  importance: [SPEC.important, 'CSS Cascade 5: importance'],
  attribute: [SPEC.sort, 'CSS Cascade 5: element-attached styles'],
  layer: [SPEC.layers, 'CSS Cascade 5: layer ordering'],
  specificity: [SPEC.specificity, 'Selectors 4: specificity'],
  order: [SPEC.sort, 'CSS Cascade 5: order of appearance'],
};
const where = (c) => (c.attr ? 'the style attribute' : c.layerName ? ['layer ', code(c.layerName)] : 'no layer');
const layer = (c) => (c.layerName ? ['layer ', code(c.layerName)] : 'styles in no layer');

function loses(w, c) {
  switch (c.beatenBy) {
    case 'importance':
      return ['Loses on importance: an ', code('!important'), ' declaration beats a normal one, whatever its layer or specificity.'];
    case 'attribute':
      return ['Loses to the style attribute, which beats any rule of the same importance before layers or specificity are compared.'];
    case 'layer':
      if (w.important) {
        return c.layerName
          ? ['Loses on layer order. For ', code('!important'), ' the order is reversed: ', layer(w), ' comes earlier than ', layer(c), ', so it wins.']
          : ['Loses on layer order. For ', code('!important'), ' the order is reversed, so any layer beats styles in no layer.'];
      }
      return w.layerName
        ? ['Loses on layer order: ', layer(w), ' comes later than ', layer(c), ', and the later layer wins.']
        : ['Loses on layer order: styles in no layer beat every layer, ', layer(c), ' included.'];
    case 'specificity':
      return ['Loses on specificity: ', code(format(w.spec)), ' beats ', code(format(c.spec)), '.'];
    case 'order':
      return ['Loses on order: the same importance, layer and specificity, so the one written later wins.'];
    default:
      return [];
  }
}

function decl(c, texts) {
  return [c.attr ? code('style="…"') : code(c.selector), ' ', texts.map((t, k) => [k ? '; ' : '', code(t)]), c.via ? [' (', code(c.via), ' is logical: here it sets the same side as the physical property)'] : null];
}

function check(g, actual) {
  const v = code(actual || '(empty)');
  switch (g.check) {
    case 'agrees':
      return ['The browser agrees: ', code('getComputedStyle'), ' gives ', v, '.'];
    case 'condition':
      return ['The winner sits inside ', code('@container'), ' or ', code('@scope'), ', which the calculator cannot test, so it may not apply. The browser gives ', v, '.'];
    case 'animated':
      return ['An animation or transition is running on this property, so the browser\'s value (', v, ') may be mid-way.'];
    case 'unknown':
      return ['The winner uses ', code('revert'), ' or ', code('revert-layer'), ', so it hands the value back to an earlier origin or layer. The browser gives ', v, '.'];
    case 'other':
      return ['The browser gives ', v, ', which another declaration in this list produces. Something here is outside what the calculator models, so trust the browser.'];
    case 'outside':
      return ['The browser gives ', v, ', which none of these declarations produce. It comes from somewhere the calculator does not read, such as a presentational attribute or a style sheet it could not open.'];
    default:
      return null;
  }
}

function group(g, k, cap) {
  const props = g.properties;
  const id = `cascade-g${k}`;
  const w = g.winner;
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title', id }, code(props[0]), props.length > 1 ? ` and ${plural(props.length - 1, 'more property', 'more properties')}` : ''),
    props.length > 1 ? h('p', { class: 'tool-note' }, props.map((p, i) => [i ? ', ' : '', code(p)])) : null,
    w ? h('p', {}, 'Wins: ', ...decl(w, g.texts.get(w.rule)), ', in ', where(w), '.') : h('p', {}, 'No declaration applies at this size.'),
    g.ranked.length > 1
      ? h('ol', { class: 'tool-reqs' }, g.ranked.slice(1).map((c) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, ...decl(c, g.texts.get(c.rule)), ', in ', where(c), '.'), h('p', { class: 'tool-note' }, ...loses(w, c)))))
      : null,
    g.skipped.length
      ? h('p', { class: 'tool-note' }, 'Not counted, because its condition is false here: ', g.skipped.map((c, i) => [i ? '; ' : '', code(c.selector), ' inside ', code(`${c.off.kind} ${c.off.text}`)]), '.')
      : null,
    w ? h('p', {}, ...check(g, cap.computed[props[0]])) : null,
    g.step ? [h('p', { class: 'tool-note' }, 'Rule: ', src(...RULE[g.step]), '.'), caseLine(cases, g.finding)] : null);
}

function selectors(r) {
  return h('ul', { class: 'tool-reqs' }, r.selectors.map((s) => h('li', { class: 'tool-req' },
    s.complexes.map((x) => h('p', { class: 'tool-req__line' }, code(x.text), ' ', h('span', { class: 'tool-tag' }, format(x.value)), x.matches ? [' ', h('span', { class: 'tool-tag' }, 'matches')] : null)),
    s.layer || s.conditions.length ? h('p', { class: 'tool-note' }, s.layer ? ['In layer ', code(s.layer), '. '] : null, s.conditions.map((c) => [code(`${c.kind} ${c.text}`), c.ok === false ? ' (false here). ' : c.ok === null ? ' (not tested). ' : ' (true here). '])) : null,
    h('ul', { class: 'tool-why' }, s.complexes.flatMap((x) => x.parts.map((p) => h('li', {}, code(p.text), ': ', code(format(p.value)), p.note ? `, ${p.note}` : '')))))));
}

function show() {
  if (!last) return;
  const { r, cap } = last;
  const all = $('[data-all]').checked;
  const contested = r.groups.filter((g) => g.ranked.length + g.skipped.length > 1);
  const list = all ? r.groups : contested;
  $('[data-all-n]').textContent = `(${nf.format(r.groups.length - contested.length)})`;
  fill($('[data-verdict]'),
    !cap.target.found
      ? h('p', {}, cap.target.error ? ['Could not pick the element: ', h('span', { class: 'tool-break' }, cap.target.error), '.'] : 'Name an element to see which declarations compete for it.')
      : [h('p', {}, 'For ', code(cap.target.label), ': ', plural(contested.length, 'property is', 'properties are'), ' set by more than one declaration.'),
        list.length ? h('ol', { class: 'tool-findings' }, list.map((g, k) => group(g, k, cap))) : null]);
}

async function go() {
  const html = $('[data-html]').value;
  const css = $('[data-css]').value;
  const target = $('[data-target]').value.trim();
  if (!css.trim() && !html.trim()) {
    status.textContent = 'Paste some CSS and HTML first.';
    $('[data-css]').focus();
    return;
  }
  status.textContent = 'Working out the cascade in the sandbox…';
  const run = sandbox({ html, css, probe, arg: { target }, width: 640, height: 360, title: 'Preview of your HTML and CSS', scripts: [`window.__splitList = ${splitList};`] });
  fill($('[data-preview]'), run.frame);
  $('[data-out]').hidden = false;
  try {
    const cap = await run.done;
    const r = explainCascade(cap);
    last = { r, cap };
    show();
    fill($('[data-layers]'), r.layers.length ? h('ol', { class: 'tool-reqs' }, [...r.layers, null].map((l) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, l ? code(l) : 'Styles in no layer')))) : h('p', {}, 'No cascade layers: every rule is in no layer.'));
    fill($('[data-selectors]'), r.selectors.length ? selectors(r) : h('p', {}, 'No style rules in what you pasted.'));
    fill($('[data-skipped]'), cap.skipped.length ? h('p', { class: 'tool-note' }, 'Not read: ', cap.skipped.map((s, i) => [i ? '; ' : '', code(s)]), '.') : null);
    const bad = r.groups.filter((g) => g.check === 'other' || g.check === 'outside').length;
    status.textContent = cap.target.found
      ? `${plural(r.groups.length, 'property group', 'property groups')} for ${cap.target.label}. ${bad ? `The browser disagrees on ${nf.format(bad)}.` : 'The browser agrees with every winner it could check.'}`
      : `${plural(r.selectors.length, 'rule', 'rules')} read. ${cap.target.error ? `Could not pick the element: ${cap.target.error}.` : ''}`;
  } catch (e) {
    last = null;
    fill($('[data-verdict]'));
    fill($('[data-selectors]'));
    fill($('[data-layers]'));
    status.textContent = `Could not check it: ${e.message}`;
  }
}

$('[data-go]').addEventListener('click', go);
$('[data-all]').addEventListener('change', show);
$('[data-sample]').addEventListener('click', async (e) => {
  const [html, css] = await Promise.all([e.currentTarget.dataset.htmlUrl, e.currentTarget.dataset.cssUrl].map((u) => fetch(u).then((r) => r.text())));
  $('[data-html]').value = html;
  $('[data-css]').value = css;
  $('[data-target]').value = '#paid';
  go();
});
