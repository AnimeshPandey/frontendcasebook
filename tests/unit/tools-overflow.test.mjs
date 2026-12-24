import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explainOverflow } from '../../src/assets/js/tools/overflow.mjs';

const captures = JSON.parse(readFileSync(new URL('../fixtures/tools/overflow/captures.json', import.meta.url), 'utf8'));
const causes = (c) => Object.fromEntries(explainOverflow(c).culprits.map((n) => [n.label, n.causes.join(',')]));

test('the broken dashboard at 320 and 375: each culprit and its cause, in Chromium, Firefox and WebKit', () => {
  const broken = captures.filter((c) => c.scene === 'broken' && c.width < 768);
  assert.equal(broken.length, 6);
  for (const c of broken) {
    const got = causes(c);
    const where = `${c.browser} at ${c.width}`;
    assert.equal(got['h1.title'], 'word', where);
    assert.equal(got['p.name'], 'flex,nowrap', where);
    assert.equal(got['img.chart'], 'media', where);
    assert.equal(got['span.badge'], 'pushed', where);
    if (!c.browser.startsWith('firefox')) assert.equal(got['span.url'], 'grid,word', where);
    assert.equal(explainOverflow(c).culprits.at(-1).causes[0], 'pushed', where);
    assert.ok(c.scroll > 0);
  }
});

test('the fixed dashboard has no culprits and no sideways scroll at any width', () => {
  const fixed = captures.filter((c) => c.scene === 'fixed');
  assert.equal(fixed.length, 9);
  for (const c of fixed) {
    assert.equal(c.scroll, 0);
    assert.deepEqual(explainOverflow(c).culprits, []);
  }
});

test('a code block that scrolls in its own box is not a culprit', () => {
  for (const c of captures) assert.ok(!explainOverflow(c).culprits.some((n) => n.path.includes('pre')));
});

test('text cut off with no ellipsis is listed, and nothing else is', () => {
  for (const c of captures.filter((x) => x.scene === 'cut')) {
    const cut = explainOverflow(c).cut.map((n) => n.label);
    assert.deepEqual(cut, c.width < 768 ? ['p.name'] : [], `${c.browser} at ${c.width}`);
  }
  for (const c of captures.filter((x) => x.scene !== 'cut')) assert.deepEqual(explainOverflow(c).cut, []);
});

test('the bookmarklet carries every cause and its explanation, and parses as a script', async () => {
  const { bookmarklet, WHY } = await import('../../src/assets/js/tools/overflow-detective.mjs');
  const { CAUSES } = await import('../../src/assets/js/tools/overflow.mjs');
  const url = bookmarklet();
  assert.ok(url.startsWith('javascript:'));
  const code = decodeURIComponent(url.slice(11));
  assert.doesNotThrow(() => new Function(code));
  for (const [id] of CAUSES) assert.ok(WHY[id] && code.includes(JSON.stringify(id)), id);
  assert.ok(WHY.wide && WHY.unknown);
  assert.ok(url.length < 12000, `${url.length} characters`);
});
