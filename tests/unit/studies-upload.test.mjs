import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/upload-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/upload-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/upload-${name}.js`, 'utf8');
const all = ['early', 'tidy', 'match', 'retry', 'upright'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['early', ['pick', 'write', 'share'], 'slow'],
    ['tidy', ['pick', 'write', 'close'], 'orphan'],
    ['match', ['pick', 'write', 'write', 'swap', 'share'], 'wrong'],
    ['retry', ['pick', 'write', 'tunnel', 'share'], 'lost'],
    ['upright', ['pick', 'write', 'write', 'share'], 'sideways'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('the time spent writing is time the upload uses', () => {
  assert.equal(without(null, ['pick', 'share']).wait, 13);
  assert.equal(without(null, ['pick', 'write', 'share']).wait, 7);
  assert.equal(without(null, ['pick', 'write', 'write', 'share']).wait, 1);
});

test('only what she kept stays on the server', () => {
  for (const actions of [['pick', 'write', 'write', 'swap', 'write', 'share'], ['pick', 'write', 'swap', 'write', 'share']]) {
    assert.deepEqual(without(null, actions).server, ['slice'], actions.join(' '));
  }
  assert.deepEqual(without(null, ['pick', 'write', 'write', 'close']).server, []);
});

test('a promise around the upload passes too', async () => {
  const fixed = code('fixed');
  const from = 'mine.request = server.upload(mine.photo, (error, id) => {';
  const to = 'const reply = new Promise((done) => { mine.request = server.upload(mine.photo, (error, id) => done({ error, id })); });\n    reply.then(({ error, id }) => {';
  assert.ok(fixed.includes(from));
  assert.deepEqual(await passing(load(fixed.replace(from, to))), [true, true, true, true, true, true]);
});

test('a swapped out photo left on the server is reported', () => {
  assert.deepEqual(summary(run(['early:on', 'match:on', 'upright:on', 'pick', 'swap', 'share'])).wrong, ['orphan']);
});

test('ticking a box while the post is open applies at once', () => {
  assert.deepEqual(without(null, ['pick']).server, []);
  assert.equal(run(['pick', 'early:on']).sends.length, 1);
  assert.deepEqual(summary(run(['early:on', 'upright:on', 'pick', 'write', 'tunnel', 'retry:on', 'share'])).wrong, []);
});

test('nothing happens after the post is made or thrown away', () => {
  for (const end of ['share', 'close']) {
    const before = run(['early:on', 'pick', 'write', end]);
    for (const action of ['pick', 'write', 'swap', 'tunnel', 'share', 'close']) assert.deepEqual(run(['early:on', 'pick', 'write', end, action]), before, `${end} then ${action}`);
  }
});

test('a photo keeps the turn it was sent with', () => {
  assert.deepEqual(summary(run(['early:on', 'pick', 'upright:on', 'write', 'share'])).wrong, ['sideways']);
});

test('starting again keeps the fixes', () => {
  assert.equal(run(['tidy:on', 'pick', 'restart']).tidy, true);
  assert.equal(run(['tidy:on', 'pick', 'reset']).tidy, false);
});

test('each predict card shows what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).upload;
  assert.equal(cards.length, 6);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});

test('the starting code only sends early, and the fix passes everything', async () => {
  assert.deepEqual(await passing(load(code('broken'))), [true, false, false, false, false, false]);
  assert.deepEqual(await passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

test('near misses are rejected', async () => {
  const fixed = code('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return load(fixed.replace(from, to));
  };
  const wrongs = {
    'nothing sent until share': load(fixed.replace("      send(post);\n    },\n    share", '    },\n    share').replace('post.caption = caption;\n', 'post.caption = caption;\n      send(post);\n')),
    'request not stopped': edit('old.request.abort();', ''),
    'finished photo not deleted': edit('if (old.id !== null) server.remove(old.id);', ''),
    'late reply kept': edit('if (!error) server.remove(id);', ''),
    'late reply used': edit('if (mine !== post) {', 'if (!post) {'),
    'old draft not dropped on a new pick': edit('      drop();\n', ''),
    'second share posts again': edit('post = null;\n  };', '};'),
    'close removes a shared post': edit('if (!shared()) drop();', 'drop();'),
    'pick replaces a shared post': edit('if (shared()) return;', ''),
    'second share changes the caption': edit('if (!post || shared()) return;', 'if (!post) return;'),
    'late error marks the new draft': edit('      if (mine !== post) {\n        if (!error) server.remove(id);\n        return;\n      }\n', '      if (mine !== post) {\n        if (error && post) post.failed = true;\n        if (!error) server.remove(id);\n        return;\n      }\n'),
    'removes nothing by name': edit('if (!error) server.remove(id);', 'server.remove(id);'),
    'thrown away photo sent again': edit('    post = null;\n    if (!old) return;', '    if (!old) return;\n    if (!old.failed) post = null;'),
    'no retry': edit('if (post?.failed) send(post);', ''),
    'retry even when nothing failed': edit('if (post?.failed) send(post);', 'if (post) send(post);'),
    'failed flag never cleared': edit('mine.failed = false;\n', ''),
    'posts without waiting for the photo': edit('if (post.id === null || post.caption === null) return;', 'if (post.caption === null) return;'),
    'failed upload counted as arrived': edit('if (error) return;\n', ''),
    'post removed once published': edit('server.publish(post.id, post.caption);', 'server.publish(post.id, post.caption);\n    server.remove(post.id);'),
  };
  for (const [name, create] of Object.entries(wrongs)) {
    assert.ok((await passing(create)).includes(false), name);
  }
});

test('right answers of other shapes pass', async () => {
  const fixed = code('fixed');
  for (const [from, to] of [
    ['if (old.id !== null) server.remove(old.id);', 'if (old.id) server.remove(old.id);'],
    ['old.request.abort();', 'if (old.id === null) old.request.abort();'],
    ['if (post?.failed) send(post);', 'if (!post?.failed) return;\n      send(post);'],
  ]) {
    assert.ok(fixed.includes(from), from);
    assert.deepEqual(await passing(load(fixed.replace(from, to))), [true, true, true, true, true, true], to);
  }
});
