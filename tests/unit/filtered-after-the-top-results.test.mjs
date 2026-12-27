import test from 'node:test';
import assert from 'node:assert/strict';

// the demo module reads window.matchMedia through its helpers
globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { DOCS, NEW_ARTICLES, search } = await import('../../src/assets/js/demos/filtered-after-the-top-results.js');

const run = (tenant, k, filterFirst, docs = DOCS) => search(docs, { tenant, k, filterFirst });

test('filtering after the cut leaves the small customer with nothing', () => {
  const r = run('cobble', 5, false);
  assert.equal(r.kept.length, 0);
  assert.equal(r.wantedRank, 10);
});

test('the largest customer never sees the fault', () => {
  assert.equal(run('alder', 5, false).kept.length, 5);
});

test('fetching more helps only until another customer publishes', () => {
  const more = [...DOCS, ...NEW_ARTICLES];
  assert.equal(run('cobble', 10, false).kept.length, 1);
  assert.equal(run('cobble', 10, false, more).kept.length, 0);
  assert.equal(run('cobble', 10, false, more).wantedRank, 16);
});

test('filtering first returns the customer\'s own best article, whatever others publish', () => {
  for (const docs of [DOCS, [...DOCS, ...NEW_ARTICLES]]) {
    const r = run('cobble', 5, true, docs);
    assert.equal(r.kept.length, 3);
    assert.equal(r.kept[0].title, 'Let teachers sign in with the studio account');
  }
});
