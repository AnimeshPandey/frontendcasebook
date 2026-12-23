import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { images, mark, MARK, report, pc } = await import('../../src/assets/js/demos/signed-once-stripped-at-every-width.js');
const is = images();
const runs = MARK.map((m) => mark(is, m));
const ok = (r) => ['site', 'platform', 'screenshot', 'edit'].map((p) => r.by[p].ok);

test('10,000 images split 3,944 site, 3,531 platform, 1,471 screenshot, 1,054 edit', () => {
  assert.deepEqual(Object.values(runs[0].by).map((b) => b.n), [3944, 3531, 1471, 1054]);
});

test('the book table: 39%, 0%, 57% and 96% overall', () => {
  assert.deepEqual(runs.map((r) => r.all), [3944, 0, 5668, 9582]);
  assert.deepEqual(runs.map((r) => pc(r.overall)), ['39%', '0%', '57%', '96%']);
  assert.deepEqual(runs.map((r) => [r.site, r.platform, r.screenshot, r.edit].map(pc)), [
    ['100%', '0%', '0%', '0%'],
    ['0%', '0%', '0%', '0%'],
    ['100%', '40%', '0%', '30%'],
    ['100%', '98%', '90%', '81%'],
  ]);
});

test('a kept manifest reaches no screenshot; the watermark finds 1,324 of 1,471', () => {
  assert.deepEqual(ok(runs[2]), [3944, 1408, 0, 316]);
  assert.deepEqual(ok(runs[3]), [3944, 3464, 1324, 850]);
});

test('the status lines say what the model counts', () => {
  assert.match(report(false).out, /0 of 10,000 images carry their credentials, not even the 3,944/);
  assert.match(report(true).out, /9,582 of 10,000 images can still be traced/);
  assert.match(report(true).detail, /reaches 5,668 \(57%\).*1,408 of 3,531 platform uploads and 316 of 1,054 crops/);
});
