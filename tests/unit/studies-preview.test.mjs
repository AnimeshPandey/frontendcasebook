import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load, tags } from '../../src/assets/js/studies/preview-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/preview-sim.mjs';

const at = (...actions) => summary(run(actions));

test('tags added by script are not there for a fetcher', () => {
  assert.deepEqual(at('share'), { title: "Bela's", photo: 'none', right: false });
  assert.deepEqual(at('render:on', 'share'), { title: 'Sourdough, ₹200', photo: 'loaf', right: true });
});

test('a new price shows only after the service forgets the page', () => {
  assert.equal(at('render:on', 'share', 'price', 'share').title, 'Sourdough, ₹200');
  assert.equal(at('render:on', 'share', 'price', 'later', 'share').title, 'Sourdough, ₹240');
});

test('a new photo at the old address stays old, even after the page is read again', () => {
  assert.equal(at('render:on', 'share', 'photo', 'later', 'share').photo, 'loaf');
  assert.equal(at('render:on', 'rename:on', 'share', 'photo', 'later', 'share').photo, 'bun');
});

test('a page behind sign-in says Sign in unless it is given safe words', () => {
  assert.equal(at('render:on', 'lock', 'share').title, 'Sign in');
  assert.deepEqual(at('render:on', 'safe:on', 'lock', 'share'), { title: 'A private order', photo: 'none', right: true });
});

test('a message already sent keeps its preview', () => {
  const s = run(['render:on', 'share', 'price', 'later', 'share']);
  assert.deepEqual(s.sent.map((m) => m.title), ['Sourdough, ₹200', 'Sourdough, ₹240']);
});

test('the broken code fails every check and the fixed code passes every one', async () => {
  const read = (kind) => load(fs.readFileSync(new URL(`../../src/_includes/study-code/preview-${kind}.js`, import.meta.url), 'utf8'));
  for (const c of checks) {
    assert.equal(await c.passes(read('broken')), false, `broken passes: ${c.name}`);
    assert.equal(await c.passes(read('fixed')), true, `fixed fails: ${c.name}`);
  }
});

test('a tag inside a script is not read', () => {
  assert.deepEqual(tags('<script>x = \'<meta property="og:title" content="a">\'</script>'), {});
  assert.deepEqual(tags('<meta property="og:title" content="a > b">'), { 'og:title': 'a > b' });
});

test('each predict card shows what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).preview;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});

test('near misses are caught', async () => {
  const fixed = fs.readFileSync(new URL('../../src/_includes/study-code/preview-fixed.js', import.meta.url), 'utf8');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return load(fixed.replace(from, to));
  };
  const wrongs = {
    'private description': edit("page.private ? 'Sign in to see your order.' : page.description", 'page.description'),
    'private title element': edit('<title>${esc(title)}', '<title>${esc(page.title)}'),
    'raw title element': edit('<title>${esc(title)}', '<title>${title}'),
    'no ampersand escape': edit('/[&<>"]/g', '/[<>"]/g'),
    'random address': edit('`.${page.image.hash}$1`', '`.${Math.random()}$1`'),
    'whole query dropped': edit('url.href', 'url.origin + url.pathname'),
    'tags in a comment': edit("].join('\\n');", "].join('\\n').replace(/^/, '<!--').concat('-->');"),
  };
  for (const [name, create] of Object.entries(wrongs)) {
    const passed = [];
    for (const c of checks) passed.push(await c.passes(create));
    assert.ok(passed.includes(false), `passes everything: ${name}`);
  }
});
