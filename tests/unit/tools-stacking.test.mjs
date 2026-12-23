import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explainStacking } from '../../src/assets/js/tools/stacking.mjs';

const captures = JSON.parse(readFileSync(new URL('../fixtures/tools/stacking/captures.json', import.meta.url), 'utf8'));

test('the verdict matches what Chromium, Firefox and WebKit really paint on top', () => {
  assert.equal(captures.length, 18);
  for (const c of captures) assert.equal(explainStacking(c).verdict.top, c.hit, `${c.browser}: ${c.scene}`);
});

test('the sample: the menu is compared as its transformed toolbar against the card', () => {
  for (const c of captures.filter((x) => x.scene.startsWith('menu under card'))) {
    const v = explainStacking(c).verdict;
    assert.equal(v.context.label, 'html');
    assert.equal(v.a.label, 'header.toolbar');
    assert.equal(v.a.self, false);
    assert.equal(v.b.label, 'article#card.card');
    const toolbar = explainStacking(c).tree.find((n) => n.label === 'header.toolbar');
    assert.deepEqual(toolbar.reasons, ['transform: matrix(1, 0, 0, 1, 0, 0)']);
  }
});

test('the modal dialog wins by the top layer, whatever the z-index', () => {
  for (const c of captures.filter((x) => x.scene.includes('top layer'))) assert.equal(explainStacking(c).verdict.topLayer, 'dialog#dlg');
});

test('a bad selector or a missing element gives a reason, not a verdict', () => {
  const c = structuredClone(captures[0]);
  c.b = { index: -1, error: '#nope is not a valid selector' };
  assert.equal(explainStacking(c).verdict, null);
});
