import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { run, used, unwatched, waiting, LENGTH } from '../../src/assets/js/studies/clip-sim.mjs';
import { checks, load } from '../../src/assets/js/studies/clip-checks.mjs';

const flick = ['wait:2', 'swipe', 'wait:2', 'swipe', 'wait:2', 'swipe', 'wait:2', 'swipe'];

test('with nothing fetched early, every swipe lands on a black screen', () => {
  const s = run(['wait:6', 'swipe']);
  assert.ok(waiting(s));
  assert.equal(run(['wait:6', 'swipe', 'wait:1']).waited, s.waited + 1);
});

test('a head start on the next clip makes the swipe play at once', () => {
  const s = run(['ahead:on', 'short:on', 'wait:6', 'swipe']);
  assert.ok(!waiting(s));
  assert.equal(run(['ahead:on', 'short:on', 'wait:6', 'swipe', 'wait:3']).waited, s.waited);
});

test('whole clips fetched early are mostly never watched', () => {
  // On a slow link the total is capped by the link, so compare on a fast one.
  const whole = run(['fault:fast', 'ahead:on', ...flick]);
  const head = run(['fault:fast', 'ahead:on', 'short:on', ...flick]);
  assert.ok(unwatched(whole) > used(whole) * 0.75, 'most of it goes unwatched');
  assert.ok(unwatched(head) < unwatched(whole) * 0.85, `${unwatched(head)} vs ${unwatched(whole)}`);
});

test('downloads for clips already passed slow the one on screen', () => {
  const kept = run(['ahead:on', ...flick, 'wait:4']);
  const dropped = run(['ahead:on', 'cancel:on', ...flick, 'wait:4']);
  assert.ok(dropped.waited < kept.waited, `${dropped.waited} vs ${kept.waited}`);
  assert.ok(unwatched(dropped) < unwatched(kept));
  assert.ok(dropped.log.some((e) => e.text.includes('Cancelled')));
});

test('Data Saver is only honoured when the app looks', () => {
  const ignored = run(['fault:saver', 'ahead:on', 'short:on', 'wait:6']);
  const kept = run(['fault:saver', 'respect:on', 'ahead:on', 'short:on', 'wait:6']);
  assert.ok(Object.keys(ignored.have).length > 1);
  assert.deepEqual(Object.keys(kept.have), ['0']);
});

test('a finished clip waits for nothing, and starting again keeps the choices', () => {
  const s = run(['fault:fast', `wait:${LENGTH + 5}`]);
  assert.equal(s.pos, LENGTH);
  assert.ok(!waiting(s));
  const again = run(['fault:fast', 'ahead:on', 'wait:4', 'swipe', 'again']);
  assert.equal(again.at, 0);
  assert.equal(again.t, 0);
  assert.ok(again.ahead);
  assert.equal(again.net, 'fast');
});

const read = (kind) => fs.readFileSync(`src/_includes/study-code/clip-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const out = [];
  for (const c of checks) if (!(await c.passes(create))) out.push(c.name);
  return out;
};

test('the shipped preloader passes one check, and the fix passes all six', async () => {
  assert.equal((await failing(read('broken'))).length, 5);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), `missing: ${from}`);
    return fixed.replace(from, to);
  };
  const shortcuts = {
    'never cancels': edit('        job.request.cancel();\n        open.delete(clip);\n', ''),
    'ignores Data Saver': edit('if (!saveData) ', ''),
    'fetches whole clips early': edit('set(id + 1, 3)', 'set(id + 1, 15)'),
    'forgets what it asked for': edit('if (job && job.seconds >= seconds) continue;', ''),
    'no head start': edit('if (!saveData) want.set(id + 1, 3).set(id + 2, 3);', ''),
    'never fills the clip swiped to': edit('if (job && job.seconds >= seconds) continue;', 'if (job) continue;'),
    'keeps the clip just passed': edit('if (want.has(clip)) continue;', 'if (want.has(clip) || clip >= id - 1) continue;'),
    'useless head start': edit('set(id + 1, 3).set(id + 2, 3)', 'set(id + 1, 0.01)'),
    'never reloads a cancelled clip': edit('        open.delete(clip);\n', ''),
    'keeps prefetches when Data Saver comes on': edit('if (want.has(clip)) continue;', 'if (saveData || want.has(clip)) continue;'),
    'cancels the clip being shown again': edit('      const want = new Map', '      if (id === this.last) open.forEach((j) => j.request.cancel());\n      this.last = id;\n      const want = new Map'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.notDeepEqual(await failing(code), [], name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).clips;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ stuck: waiting(s), black: s.waited }, card.shows, card.ask);
  }
});

test('a preloader written from the documented signature is not failed for it', async () => {
  assert.deepEqual(await failing(read('fixed').replace('{ saveData = false } = {}', '{ saveData }')), []);
});
