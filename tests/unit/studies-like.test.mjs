import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/like-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/like-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/like-${name}.js`, 'utf8');
const all = ['set', 'queue', 'settle', 'count', 'double'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['set', ['flicker', 'wait', 'reload'], 'flip'],
    ['queue', ['tap', 'tap', 'wait', 'reload'], 'stale'],
    ['settle', ['tunnel', 'wait', 'reload'], 'ghost'],
    ['count', ['tap', 'wait', 'reload'], 'count'],
    ['double', ['tap', 'wait', 'double', 'wait'], 'unliked'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('with every fix, the screen ends on the last wish or says why not', () => {
  assert.deepEqual(without(null, ['tap', 'tap', 'tap', 'wait']), { liked: true, server: true, count: 1205, wrong: [] });
  const failed = run([...all.map((f) => `${f}:on`), 'tunnel', 'wait']);
  assert.deepEqual([failed.liked, failed.server, failed.note], [false, false, 'Could not save. Tap to try again']);
});

test('the page never blames what did not happen', () => {
  assert.deepEqual(without(null, ['tap', 'wait', 'tunnel', 'wait']).wrong, []);
  assert.deepEqual(summary(run(['set:on', 'tap', 'wait', 'tunnel', 'wait'])).wrong, ['ghost']);
  assert.deepEqual(summary(run(['tunnel', 'wait', 'tap', 'wait'])).wrong, ['ghost', 'drift']);
  assert.deepEqual(summary(run(['flicker', 'set:on', 'wait'])).wrong, ['flip']);
  assert.deepEqual(summary(run(['set:on', 'queue:on', 'tap', 'tap', 'queue:off', 'wait'])).wrong, []);
  assert.deepEqual(summary(run(['set:on', 'settle:on', 'tap', 'tap', 'tunnel', 'tap', 'wait'])).wrong, ['stale']);
  assert.deepEqual(summary(run(['set:on', 'queue:on', 'tap', 'tunnel', 'tap', 'wait'])).wrong, []);
  assert.equal(run(['set:on', 'queue:on', 'tap', 'tunnel', 'tap', 'tap', 'wait']).reqs.at(-1).state, 'lost');
});

test('start again keeps the boxes and forgets the rest', () => {
  const state = run(['set:on', 'tap', 'wait', 'reload', 'restart']);
  assert.equal(state.set, true);
  assert.deepEqual(summary(state), { liked: false, server: false, count: 1204, wrong: [] });
});

test('the predict cards show what the model does', () => {
  const { like } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(like.length, 6);
  for (const c of like) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code passes one check and the solution passes all six', async () => {
  assert.deepEqual(await passing(load(code('broken'))), [true, false, false, false, false, false]);
  assert.deepEqual(await passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', async () => {
  for (const [name, create] of Object.entries({
    'no queue': edit('if (busy || (want === saved && !unsure)) return;', 'if (want === saved && !unsure) return;'),
    'newest wish never sent': edit('    busy = false;\n    sync();', '    busy = false;'),
    'no rollback': edit('        want = saved;\n', ''),
    'rollback undoes a newer tap': edit('unsure = taps !== tapped;', 'unsure = false;'),
    'a failure always unlikes': edit('        want = saved;\n', '        want = false;\n'),
    'a lost reply forgotten': edit('(want === saved && !unsure)', 'want === saved'),
    'reload forgets the server': edit('want = saved = post.liked;', 'want = post.liked;'),
    'starting state ignored': edit('let want = liked;\n  let saved = liked;', 'let want = false;\n  let saved = false;'),
    'stays busy after a failure': edit('        draw();\n      }\n    }\n    busy = false;', '        draw();\n        return;\n      }\n    }\n    busy = false;'),
    'count counts them twice': edit('others = post.count - (post.liked ? 1 : 0);', 'others = post.count;'),
    'double tap toggles': edit('if (!want) set(true);', 'set(!want);'),
    'shows only after the reply': edit('    taps += 1;\n    draw();', '    taps += 1;'),
  })) assert.ok((await passing(create)).includes(false), name);
});

test('other right shapes pass', async () => {
  const chain = load(`function createLike(send, show, { liked, others }) {
    let want = liked, saved = liked, taps = 0, queue = Promise.resolve();
    const draw = () => show({ liked: want, count: others + (want ? 1 : 0) });
    const set = (next) => {
      want = next; draw();
      const mine = ++taps;
      queue = queue.then(() => send(next)).then(() => { saved = next; }, () => { if (mine === taps) { want = saved; draw(); } });
    };
    return {
      tap: () => set(!want),
      doubleTap: () => { if (!want) set(true); },
      reload(post) { others = post.count - (post.liked ? 1 : 0); want = saved = post.liked; draw(); },
    };
  }`);
  assert.deepEqual(await passing(chain), [true, true, true, true, true, true]);
});
