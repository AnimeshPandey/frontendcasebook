import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const rounds = createRequire(import.meta.url)('../../src/_data/machineCoding.js')();
const guides = new URL('../../src/guides/', import.meta.url);
// The tests and the fake server import nothing, so Node can read them as they are.
const load = async (slug, file) => (await import(`data:text/javascript,${encodeURIComponent(rounds.find((r) => r.slug === slug).exercise[file])}`)).default;

test('there is a round for every folder, in one order', () => {
  const folders = readdirSync(new URL('../../src/machine-coding/', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory());
  assert.equal(rounds.length, folders.length);
  assert.deepEqual(rounds.map((r) => r.order), rounds.map((_, i) => i + 1));
});

for (const round of rounds) {
  test(`${round.slug}: every requirement has a test and every test a requirement`, async () => {
    const tests = await load(round.slug, 'testSource');
    assert.deepEqual(tests.map((t) => t.id), round.requirements.map((r) => r.id));
    assert.ok(tests.every((t) => typeof t.run === 'function'));
  });

  test(`${round.slug}: the page has what it needs`, async () => {
    for (const key of ['title', 'summary', 'level', 'minutes']) assert.ok(round[key], key);
    for (const key of ['brief', 'server', 'requirements', 'review', 'sources', 'guides']) assert.ok(round[key].length, key);
    for (const ref of round.guides) assert.ok(existsSync(new URL(`${ref}.md`, guides)), ref);
    assert.ok((await load(round.slug, 'tape')).net.length);
  });
}
