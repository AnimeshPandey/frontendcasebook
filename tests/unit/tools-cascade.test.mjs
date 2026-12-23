import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { specificity, splitList, layerOrder, layerName, decide, explainCascade } from '../../src/assets/js/tools/cascade.mjs';

const captures = JSON.parse(readFileSync(new URL('../fixtures/tools/cascade/captures.json', import.meta.url), 'utf8'));
const sp = (s, amp) => specificity(s, amp).value;

// Expected values follow Selectors 4 §15; its own examples are marked "spec".
const CASES = [
  ['*', [0, 0, 0], 'spec'],
  ['LI', [0, 0, 1], 'spec'],
  ['UL LI', [0, 0, 2], 'spec'],
  ['UL OL+LI', [0, 0, 3], 'spec'],
  ['H1 + *[REL=up]', [0, 1, 1], 'spec'],
  ['UL OL LI.red', [0, 1, 3], 'spec'],
  ['LI.red.level', [0, 2, 1], 'spec'],
  ['#x34y', [1, 0, 0], 'spec'],
  ['#s12:not(FOO)', [1, 0, 1], 'spec'],
  ['.foo :is(.bar, #baz)', [1, 1, 0], 'spec'],
  [':is(em, #foo)', [1, 0, 0], 'spec'],
  ['.qux:where(em, #foo#bar#baz)', [0, 1, 0], 'spec'],
  [':nth-child(even of li, .item)', [0, 2, 0], 'spec'],
  [':not(em, strong#foo)', [1, 0, 1], 'spec'],
  ['#a#a', [2, 0, 0], 'repeats count'],
  ['.a.a.a', [0, 3, 0], 'repeats count'],
  ['a:hover', [0, 1, 1], 'pseudo-class'],
  ['input[type="checkbox" i]:checked', [0, 2, 1], 'attribute and pseudo-class'],
  ['[data-x="a,b"]', [0, 1, 0], 'comma inside a string'],
  ['p::before', [0, 0, 2], 'pseudo-element'],
  ['p:before', [0, 0, 2], 'legacy pseudo-element'],
  ['a::first-line', [0, 0, 2], 'pseudo-element'],
  ['li:first-child', [0, 1, 1], 'pseudo-class, not element'],
  ['::before:hover', [0, 1, 1], 'pseudo-class after a pseudo-element'],
  [':where(#a) .b', [0, 1, 0], 'where is zero'],
  [':where(.a, #b)', [0, 0, 0], 'where is zero'],
  [':has(> img)', [0, 0, 1], 'has takes its argument'],
  [':has(.a, #b)', [1, 0, 0], 'has takes the most specific'],
  ['a:is(:hover, :focus)', [0, 1, 1], 'is takes the most specific'],
  [':is(.a :where(#b))', [0, 1, 0], 'where inside is'],
  [':not(.a):not(.b)', [0, 2, 0], 'each not counts'],
  [':nth-child(2n+1)', [0, 1, 0], 'nth-child alone is a pseudo-class'],
  [':nth-last-child(2 of #a, .b)', [1, 1, 0], 'nth-last-child plus its of list'],
  [':nth-of-type(2)', [0, 1, 0], 'no of list'],
  ['*|*', [0, 0, 0], 'universal with namespace'],
  ['svg|a', [0, 0, 1], 'namespace prefix is not counted'],
  ['#\\31 23 .\\:hover', [1, 1, 0], 'escapes are part of the name'],
  ['ul > li ~ li + li', [0, 0, 4], 'combinators add nothing'],
  ['html body main article h1.title span', [0, 1, 6], 'long chain'],
  [':root', [0, 1, 0], 'pseudo-class'],
  ['::slotted(span.x)', [0, 1, 2], 'CSS Shadow: pseudo-element plus argument'],
  [':host', [0, 1, 0], 'CSS Shadow: pseudo-class'],
  [':host(.dark)', [0, 2, 0], 'CSS Shadow: pseudo-class plus argument'],
  [':host-context(.dark)', [0, 2, 0], 'CSS Shadow: pseudo-class plus argument'],
  ['::part(label)', [0, 0, 1], 'pseudo-element'],
  [':lang(en):dir(rtl)', [0, 2, 0], 'two pseudo-classes'],
];

test(`specificity of ${CASES.length} selectors, from Selectors 4 section 15`, () => {
  assert.ok(CASES.length >= 30);
  for (const [sel, want, why] of CASES) assert.deepEqual(sp(sel), want, `${sel} (${why})`);
});

test('the nesting selector takes the largest of its parent list, as CSS Nesting says', () => {
  // CSS Nesting 1, the "#a, b { & c }" example: & is [1,0,0], so & c is [1,0,1].
  assert.deepEqual(sp('& c', [1, 0, 0]), [1, 0, 1]);
  assert.deepEqual(sp(':where(&) c', [1, 0, 0]), [0, 0, 1]);
  const cap = { layers: [], rules: [
    { id: 0, selector: '#a, b', complexes: ['#a', 'b'], parent: null, decl: false, layer: null, conditions: [], matched: [false, true], order: 0, decls: [] },
    { id: 1, selector: '& c', complexes: ['& c'], parent: 0, decl: false, layer: null, conditions: [], matched: [true], order: 1, decls: [] },
    { id: 2, selector: '> d', complexes: ['> d'], parent: 0, decl: false, layer: null, conditions: [], matched: [true], order: 2, decls: [] },
  ], attr: null, computed: {}, resolved: {}, animated: [] };
  const s = explainCascade(cap).selectors;
  assert.deepEqual(s[1].complexes[0].value, [1, 0, 1]);
  assert.deepEqual(s[2].complexes[0].value, [1, 0, 1], 'an implied & counts too');
});

test('a selector list splits at top-level commas only', () => {
  assert.deepEqual(splitList('a, :is(b, c), [x="1,2"], d'), ['a', ':is(b, c)', '[x="1,2"]', 'd']);
  assert.deepEqual(splitList('.a\\,b, .c'), ['.a\\,b', '.c']);
});

test('the parts list says what each column counted', () => {
  const { parts } = specificity('#nav .item a:hover');
  assert.deepEqual(parts.map((p) => [p.text, p.value.join('')]), [['#nav', '100'], ['.item', '010'], ['a', '001'], [':hover', '010']]);
});

test('layer order: first declared first, nested layers inside their parent, unlayered last (Cascade 5, 6.4.3)', () => {
  // Cascade 5's own layer-ordering example.
  const events = [['reset', 'type'], ['framework'], ['framework', 'theme'], ['reset']].map((path) => ({ path, live: true }));
  assert.deepEqual(layerOrder(events), ['reset.type', 'reset', 'framework.theme', 'framework', '']);
  assert.deepEqual(layerOrder([{ path: ['layout'], live: false }, { path: ['theme'], live: true }, { path: ['layout'], live: true }]), ['theme', 'layout', '']);
  assert.equal(layerName('\u00001.base'), 'anonymous layer 1.base');
});

test('cascade sort: importance, then style attribute, then layer (reversed for !important), then specificity, then order', () => {
  const d = (o) => ({ important: false, attr: false, layer: 2, spec: [0, 1, 0], order: 0, ...o });
  assert.deepEqual(decide(d({ important: true, spec: [0, 0, 0] }), d({ spec: [9, 0, 0] })), { wins: true, step: 'importance' });
  assert.deepEqual(decide(d({ attr: true }), d({ spec: [9, 0, 0] })), { wins: true, step: 'attribute' });
  assert.deepEqual(decide(d({ layer: 2 }), d({ layer: 0, spec: [9, 0, 0] })), { wins: true, step: 'layer' });
  assert.deepEqual(decide(d({ layer: 0, important: true }), d({ layer: 2, important: true })), { wins: true, step: 'layer' });
  assert.deepEqual(decide(d({ spec: [1, 0, 0] }), d({ spec: [0, 9, 9], order: 5 })), { wins: true, step: 'specificity' });
  assert.deepEqual(decide(d({ order: 3 }), d({ order: 1 })), { wins: true, step: 'order' });
});

test('every winner in the captures is the value getComputedStyle reports, in Chromium, Firefox and WebKit', () => {
  assert.equal(new Set(captures.map((c) => c.browser.split(' ')[0])).size, 3);
  for (const c of captures) {
    const r = explainCascade(c);
    for (const g of r.groups) {
      if (!g.winner) continue;
      assert.equal(g.check, c.expect?.[g.properties[0]]?.check || 'agrees', `${c.browser} ${c.scene}: ${g.properties.join(', ')}`);
    }
  }
});

test('the sample: each property is decided by the step its scene was built for', () => {
  for (const c of captures.filter((x) => x.expect)) {
    const groups = explainCascade(c).groups;
    for (const [prop, want] of Object.entries(c.expect)) {
      const g = groups.find((x) => x.properties.includes(prop));
      assert.ok(g, `${c.browser} ${c.scene}: no ${prop}`);
      if (want.step !== undefined) assert.equal(g.step, want.step, `${c.browser} ${c.scene}: ${prop} step`);
      if (want.winner) assert.equal(g.winner.selector, want.winner, `${c.browser} ${c.scene}: ${prop} winner`);
      if (want.finding !== undefined) assert.equal(g.finding, want.finding, `${c.browser} ${c.scene}: ${prop} finding`);
    }
  }
});
