import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadPractice } = require('../../lib/challenges.js');
const root = new URL('../../src/drills/', import.meta.url);
const slugs = fs.readdirSync(root).filter((name) => fs.existsSync(new URL(`${name}/index.md`, root)));

// The same comparison the page uses (src/assets/js/challenges/tester.js).
const plain = (v) => {
  if (Array.isArray(v)) return `[${v.map(plain).join(', ')}]`;
  return typeof v === 'string' ? v : JSON.stringify(v);
};
// setImmediate is not faked, so this waits for every queued promise callback.
const settle = () => new Promise((done) => setImmediate(done));
const t = {
  equal: (actual, expected, what) => assert.equal(plain(actual), plain(expected), what),
  ok: (value, what) => assert.ok(value, what),
  // One millisecond at a time, letting promise callbacks run before each step, as a browser would.
  async tick(ms) {
    for (let i = 0; i < ms; i++) {
      await settle();
      mock.timers.tick(1);
    }
    await settle();
  },
};

async function failures(slug, file) {
  const checks = (await import(new URL(`${slug}/files/checks.js`, root))).default;
  const answer = await import(new URL(`${slug}/files/${file}`, root));
  const failed = [];
  for (const check of checks) {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    globalThis.window = { answer };
    try {
      await check.run(t);
    } catch (error) {
      failed.push(`${check.id}: ${error.message}`);
    } finally {
      mock.timers.reset();
      delete globalThis.window;
    }
  }
  return failed;
}

// Page drills need a real DOM: tests/e2e/drills.spec.ts covers those.
const needsPage = (slug) => JSON.parse(fs.readFileSync(new URL(`${slug}/files/practice.json`, root), 'utf8')).dom;

for (const slug of slugs.filter((name) => !needsPage(name))) {
  test(`drill ${slug}: the solution passes every check and the starter does not`, async () => {
    assert.deepEqual(await failures(slug, 'answer.js'), []);
    assert.notEqual((await failures(slug, 'solution.js')).length, 0, 'the starter passes every check');
    const spec = loadPractice(`drills/${slug}/files`);
    assert.deepEqual(spec.rungs.solve.checks, Object.keys(spec.names));
  });
}
