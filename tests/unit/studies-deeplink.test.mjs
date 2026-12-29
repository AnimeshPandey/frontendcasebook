import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, summary } from '../../src/assets/js/studies/deeplink-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/deeplink-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/deeplink-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};
const at = (actions) => summary(run(actions));

test('a tapped link needs the app to read its path', () => {
  assert.equal(at(['tap']).screen, 'home');
  assert.equal(at(['route:on', 'tap']).screen, 'gig');
});

test('the gig is lost at sign-in unless it is kept', () => {
  assert.equal(at(['route:on', 'signout', 'tap', 'signin']).screen, 'home');
  assert.equal(at(['route:on', 'keep:on', 'signout', 'tap', 'signin']).screen, 'gig');
});

test('a redirected link file sends the link to the browser', () => {
  assert.equal(at(['route:on', 'moved', 'tap']).screen, 'web');
  assert.equal(at(['route:on', 'direct:on', 'moved', 'tap']).screen, 'gig');
});

test('an install forgets the gig unless the referrer carries it', () => {
  const trip = ['route:on', 'keep:on', 'remove', 'tap', 'get', 'install'];
  assert.equal(at([...trip, 'signin']).screen, 'home');
  assert.deepEqual(at(trip), { screen: 'signin', waiting: null });
  assert.deepEqual(at(['referrer:on', ...trip]), { screen: 'signin', waiting: 'gig' });
  assert.equal(at(['route:on', 'keep:on', 'referrer:on', 'remove', 'tap', 'get', 'install', 'signin']).screen, 'gig');
  assert.equal(at(['route:on', 'keep:on', 'remove', 'tap', 'get', 'install', 'signin', 'back', 'tap']).screen, 'gig');
});

test('the app keeps holding the gig while she is away from sign-in', () => {
  const held = ['route:on', 'keep:on', 'signout', 'tap'];
  assert.equal(at([...held, 'back']).waiting, 'gig');
  assert.equal(at([...held, 'direct:on']).waiting, 'gig');
  assert.equal(at([...held, 'keep:off']).waiting, null);
  assert.equal(at([...held, 'back', 'remove']).waiting, null);
});

test('the fix also accepts handlers that answer with a promise', async () => {
  const code = read('fixed').replaceAll(/^    (on[A-Za-z]+)\(/gm, '    async $1(');
  assert.deepEqual(await failing(code), []);
});

test('buttons from other screens do nothing', () => {
  assert.equal(at(['signin']).screen, 'chat');
  assert.equal(at(['tap', 'signout', 'tap', 'get', 'install']).screen, 'home');
  assert.equal(at(['moved', 'tap', 'get']).screen, 'web');
});

test('the starting code fails and the fix passes', async () => {
  assert.ok((await failing(read('broken'))).length >= 5);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return fixed.replace(from, to);
  };
  const shortcuts = {
    'matches the host by its ending': edit("link.hostname === 'gigs.example'", "link.hostname.endsWith('gigs.example')"),
    'searches the whole address': edit("link.hostname === 'gigs.example'", "url.includes('gigs.example')"),
    'matches a gig anywhere in the path': edit('/^\\/gig\\/(\\d+)$/', '/\\/gig\\/(\\d+)/'),
    'takes any id': edit('(\\d+)$', '([^/]+)$'),
    'forgets the link at sign-in': edit('env.save(url);\n', ''),
    'never clears it': edit('env.clear();\n', ''),
    'keeps the first link': edit('env.save(url);', 'if (!env.saved()) env.save(url);'),
    'sends strangers to the browser': edit('if (!go(url) && ours(url))', 'if (!go(url))'),
    'ignores the referrer': edit("new URLSearchParams(referrer).get('link')", 'null'),
    'opens the gig before sign-in': edit('if (env.signedIn()) env.show', 'if (true) env.show'),
    'accepts plain http': edit("link.protocol === 'https:' && ", ''),
    'accepts any subdomain': edit("link.hostname === 'gigs.example'", "(link.hostname === 'gigs.example' || link.hostname.endsWith('.gigs.example'))"),
    'holds the link only in memory': edit('function go(url) {', 'let held = null;\n  function go(url) {').replace('env.save(url);', 'held = url;').replace('const url = env.saved();\n      env.clear();', 'const url = held;\n      held = null;'),
    'shows sign-in to somebody signed in': edit("env.show(env.signedIn() ? 'home' : 'signin')", "env.show('signin')"),
    'drops our other pages when signed out': edit('&& ours(url)) env.openInBrowser', '&& ours(url) && env.signedIn()) env.openInBrowser'),
    'lets the referrer override a tap': edit('if (linked) return;', ''),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.ok((await failing(code)).length, name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).deeplink;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(at(card.do), card.shows, card.ask);
});
