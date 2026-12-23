import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { run, publish, check, laptopTarball, digest, RELEASES, TAGS } = await import('../../src/assets/js/demos/a-release-no-commit-contains.js');

test('from laptops, 1 of 4 versions matches a build of its tag and 0 name a commit', () => {
  const r = run('broken');
  assert.deepEqual([r.matches, r.traced, r.signed, r.total], [1, 0, 4, 4]);
  assert.deepEqual(r.rows.map((x) => x.c.matches), [true, false, false, false]);
});

test('the three laptop slips: an uncommitted line, an unmerged component, a stale build', () => {
  const [, a, b, c] = run('broken').rows.map((x) => x.c.diffs);
  assert.deepEqual(a, [{ file: 'dist/ui.css', extra: ['.btn { outline: 2px solid red; }'], missing: [] }]);
  assert.deepEqual(b, [{ file: 'dist/ui.js', extra: ['export function DatePicker() {}'], missing: [] }]);
  assert.deepEqual(c, [{ file: 'dist/ui.js', extra: [], missing: ['tooltip.closeOnEscape = true;'] }]);
});

test('through the workflow, 4 of 4 match and their provenance names the tagged commit and tarball', () => {
  const r = run('fixed');
  assert.deepEqual([r.matches, r.traced, r.signed], [4, 4, 4]);
  assert.equal(r.rows[1].left[0].extra[0], '.btn { outline: 2px solid red; }');
  const p = publish(RELEASES[1], 'fixed', 1);
  assert.equal(p.provenance.commit, TAGS['v4.2.1']);
  assert.equal(p.provenance.digest, digest(p.files));
  assert.equal(p.approvedBy, 'Teodor');
});

test('provenance for one tarball does not trace a different one', () => {
  const p = publish(RELEASES[1], 'fixed', 1);
  assert.equal(check({ ...p, files: laptopTarball(RELEASES[1]) }).traced, false);
});
