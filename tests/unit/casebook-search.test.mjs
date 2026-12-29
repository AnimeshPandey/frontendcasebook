import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSearch } from '../../src/assets/js/casebook-search.mjs';
import { createEngine, detectPaste, oneEditApart, shape, stem, words } from '../../src/assets/js/search-engine.mjs';
import { buildIndex } from '../../scripts/build-search-index.mjs';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));
const engine = createEngine(buildIndex());
const topCases = (query) => engine.find(query).results.filter((r) => r.doc.type === 'case').slice(0, 3).map((r) => r.doc.slug);

// The reader's own queries; more written the same way as cases were added; and a set written before
// the engine and never tuned against.
for (const [name, wantTop3, wantFirst] of [['bug-finder-queries', 1, 19 / 22], ['bug-finder-more', 1, 0.7], ['bug-finder-heldout', 0.9, 0.6]]) {
  describe(name, () => {
    const set = read(name).filter((q) => q.expect.length);
    it('puts the right case in the top three', () => {
      const missed = set.filter((q) => !topCases(q.query).some((slug) => q.expect.includes(slug))).map((q) => q.query);
      assert.ok(1 - missed.length / set.length >= wantTop3, `missed: ${missed.join(' | ')}`);
    });
    it('puts it first often enough', () => {
      const first = set.filter((q) => q.expect.includes(topCases(q.query)[0])).length;
      assert.ok(first / set.length >= wantFirst, `${first} of ${set.length} first`);
    });
  });
}

describe('the engine', () => {
  it('does not let new guides move the cases', () => {
    const index = buildIndex();
    const queries = read('bug-finder-heldout').filter((q) => q.expect.length).map((q) => q.query);
    // Guides made of the reader's own words are the hardest case: they compete for every term.
    const more = { ...index, guides: [...index.guides, ...queries.map((q, i) => ({ type: 'guide', slug: `new-${i}`, title: q, principle: q.repeat(3), url: `/guides/new-${i}/` }))] };
    const cases = (e, query) => e.find(query, { limit: 100 }).results.filter((r) => r.doc.type === 'case').slice(0, 3).map((r) => r.doc.slug);
    const before = createEngine(index);
    const after = createEngine(more);
    for (const query of queries) assert.deepEqual(cases(after, query), cases(before, query), query);
  });

  it('always has something to offer for the queries in both sets', () => {
    for (const { query } of [...read('bug-finder-queries'), ...read('bug-finder-more'), ...read('bug-finder-heldout')]) assert.ok(engine.find(query).results.length, query);
  });

  it('holds up to hostile input', () => {
    const trace = `TypeError: x is not a function\n${'    at render (https://a.example/assets/app.3f9a1c2b7d.js:1:2345)\n'.repeat(120)}`;
    for (const query of ['', '   ', '!!!???', '🔥🔥🔥', 'страница не загружается', '<img src=x onerror=alert(1)>', 'a'.repeat(5000), trace]) {
      const found = engine.find(query);
      assert.ok(Array.isArray(found.results), query.slice(0, 40));
    }
    assert.equal(engine.find('!!!???').results.length, 0);
    assert.equal(engine.find('zzznonexistentqueryzzz').results.length, 0);
  });

  it('forgives one slip and finishes a half typed word', () => {
    assert.ok(topCases('hydratoin mismatch').includes('hydration-two-trees'));
    assert.ok(engine.find('flexb').results.length > 0);
  });

  it('says when it is only guessing', () => {
    assert.equal(engine.find('my sandwich is cold in the morning').strong, false);
    assert.equal(engine.find('ResizeObserver loop completed with undelivered notifications').strong, true);
  });

  it('splits, stems and compares words', () => {
    assert.equal(stem('scrolling'), stem('scrolls'));
    assert.equal(stem('cached'), stem('caching'));
    assert.ok(words('ChunkLoadError').includes('chunk'));
    assert.ok(words('z-index').includes('zindex'));
    assert.ok(oneEditApart('scrol', 'scroll'));
    assert.ok(oneEditApart('hydratoin', 'hydration'));
    assert.ok(!oneEditApart('load', 'leads'));
    assert.doesNotMatch(shape('at f (https://x.test/a/b.js:10:20) build 3f9a1c2b7d'), /x\.test|3f9a1c2b7d|:10/);
  });

  it('knows which tool reads a pasted file', () => {
    assert.equal(detectPaste('{"log":{"version":"1.2","entries":[]}}').url, '/tools/har/');
    assert.equal(detectPaste('{"lighthouseVersion":"12.0.0"}').url, '/tools/lighthouse/');
    assert.equal(detectPaste('{"traceEvents":[]}').url, '/tools/trace/');
    assert.equal(detectPaste('TypeError: a\n    at f (https://x.test/a.js:1:2)\n    at g (https://x.test/a.js:3:4)').url, '/tools/stack/');
    assert.equal(detectPaste('content-type: text/html\ncache-control: no-store').url, '/tools/headers/');
    assert.equal(detectPaste('<button></button>').url, '/tools/names/');
    assert.equal(detectPaste('my modal scrolls the page'), null);
  });
});

describe('loading the index', () => {
  const index = { cases: [{ type: 'case', slug: 'key-prop-identity', title: 'Keys Are Identity', track: 'react', status: 'live', url: '/key-prop-identity/' }] };
  const resolving = (data) => () => Promise.resolve({ ok: true, json: () => Promise.resolve(data) });

  it('does not fetch for an empty query, and fetches once for many', async () => {
    let fetched = 0;
    const api = createSearch(() => { fetched++; return resolving(index)(); });
    assert.deepEqual(await api.search('   '), []);
    assert.equal(fetched, 0);
    assert.equal((await api.search('identity'))[0].doc.slug, 'key-prop-identity');
    await api.search('keys');
    assert.equal(fetched, 1);
  });

  it('returns nothing, without throwing, when the index cannot be read', async () => {
    assert.deepEqual(await createSearch(() => Promise.reject(new Error('down'))).search('keys'), []);
    assert.deepEqual(await createSearch(() => Promise.resolve({ ok: false })).search('keys'), []);
  });
});

describe('exercises', () => {
  it('are searched apart from everything else', async () => {
    const index = buildIndex();
    const search = createSearch(async () => ({ ok: true, json: async () => index }));
    const found = await search.find('debounce with cancel');
    assert.equal(found.drills[0]?.doc.url, '/drills/debounce-with-cancel/');
    assert.ok(found.results.every((r) => r.doc.type !== 'drill'));
  });
});

describe('tools, challenges, posts, terms and tapes', () => {
  const index = buildIndex();
  const search = createSearch(async () => ({ ok: true, json: async () => index }));
  const urls = async (query) => (await search.find(query)).more.map((r) => r.doc.url);

  it('are found by name and kept out of the case results', async () => {
    for (const kind of ['tool', 'challenge', 'post', 'term', 'tape']) {
      const doc = index.more.find((d) => d.type === kind);
      assert.ok(doc, kind);
      const found = await search.find(doc.title);
      assert.ok(found.more.some((r) => r.doc.url === doc.url), `${kind}: ${doc.title}`);
      assert.ok(found.results.every((r) => !['tool', 'challenge', 'post', 'term', 'tape'].includes(r.doc.type)), kind);
    }
  });

  it('every entry has a title, a line and a site address', () => {
    for (const d of index.more) {
      assert.ok(d.title && d.principle && /^\/[a-z]/.test(d.url), JSON.stringify(d).slice(0, 120));
    }
  });

  it('links only glossary terms that the glossary page lists', () => {
    const json = (p) => JSON.parse(fs.readFileSync(new URL(`../../src/_data/${p}.json`, import.meta.url), 'utf8'));
    const own = json('casebook-glossary');
    const live = new Set(json('manifest').cases.filter((c) => c.status === 'live').map((c) => c.slug));
    const listed = new Set([
      ...json('fdm/glossary').map((g) => g.name),
      ...Object.entries(own.cases).filter(([slug]) => live.has(slug)).map(([, name]) => name),
    ]);
    const terms = index.more.filter((d) => d.type === 'term');
    assert.ok(terms.length > 100);
    assert.deepEqual(terms.filter((d) => !listed.has(d.title)).map((d) => d.title), []);
  });

  it('offers nothing for nonsense', async () => {
    assert.deepEqual(await urls('zzznonexistentqueryzzz'), []);
  });
});
