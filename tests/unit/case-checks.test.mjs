import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { caseHtml } = createRequire(import.meta.url)('../../lib/case-source.js');

const dir = new URL('../../src/cases/', import.meta.url);
const all = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
  .map((d) => ({ slug: d.name, src: caseHtml(d.name) || '' }));
const stories = all.filter((c) => /^story: true$/m.test(c.src));
const live = new Set(JSON.parse(readFileSync(new URL('../fixtures/live-slugs.json', import.meta.url), 'utf8')));
// Live cases still waiting for their Check yourself chapter; this may only fall.
const STILL_WITHOUT = 116;

test('story cases carry well-formed checks and a 3-question Your turn', () => {
  assert.ok(stories.length >= 3, 'expected at least the 3 pilot story cases');
  for (const { slug, src } of stories) {
    const checks = src.split('<div class="case-check" ').slice(1).map((s) => s.split('\n</div>')[0]);
    assert.ok(checks.length >= 3, `${slug}: only ${checks.length} checks`);
    for (const c of checks) {
      const kind = c.match(/data-check="(\w+)"/)?.[1];
      assert.ok(['predict', 'spot', 'recall'].includes(kind), `${slug}: unknown check kind ${kind}`);
      assert.equal((c.match(/ data-correct>/g) || []).length, 1, `${slug}: a ${kind} check needs exactly one correct option`);
      assert.ok((c.match(/class="case-check__opt"/g) || []).length >= 2, `${slug}: a ${kind} check needs 2+ options`);
      assert.match(c, /class="case-check__why"/, `${slug}: a ${kind} check has no explanation`);
      if (kind === 'spot') assert.match(c, /class="case-check__hint"/, `${slug}: spot check has no hint`);
    }
    const spots = checks.map((c) => [...c.matchAll(/class="case-check__opt"( data-correct)?/g)].findIndex((m) => m[1]));
    assert.ok(new Set(spots).size > 1, `${slug}: the right answer sits in position ${spots[0] + 1} in every check`);
    const turn = src.match(/data-chapter="your-turn">([\s\S]*?)\n<\/section>/);
    assert.ok(turn, `${slug}: no your-turn chapter`);
    assert.equal((turn[1].match(/data-check="recall"/g) || []).length, 3, `${slug}: Your turn needs 3 recall questions`);
    assert.ok(src.indexOf('data-chapter="your-turn"') < src.indexOf('data-chapter="takeaway"'), `${slug}: Your turn must come before the takeaway`);
  }
});

test('every other case ends with a Check yourself chapter of three levelled checks', () => {
  const without = [];
  const scheduled = [];
  for (const { slug, src } of all.filter((c) => !stories.includes(c))) {
    const ch = src.match(/data-chapter="check">([\s\S]*?)\n<\/section>/);
    if (!ch) { (live.has(slug) ? without : scheduled).push(slug); continue; }
    const checks = ch[1].split('<div class="case-check" ').slice(1).map((c) => c.split('\n</div>')[0]);
    assert.equal(checks.length, 3, `${slug}: Check yourself needs 3 checks`);
    assert.deepEqual(checks.map((c) => c.match(/data-level="(\w+)"/)?.[1]), ['junior', 'mid', 'staff'], `${slug}: one check per level, junior to staff`);
    for (const c of checks) {
      assert.equal((c.match(/ data-correct>/g) || []).length, 1, `${slug}: a check needs exactly one correct option`);
      const n = (c.match(/class="case-check__opt"/g) || []).length;
      assert.ok(n >= 3 && n <= 4, `${slug}: a check has ${n} options, not 3 or 4`);
      assert.match(c, /class="case-check__why">\S/, `${slug}: a check has no explanation`);
      assert.doesNotMatch(c, /[\u2013\u2014]|\s-\s|`|\*\*|(all|none) of the above/i, `${slug}: dashes, Markdown or "all/none of the above" in a check`);
    }
    const spots = checks.map((c) => [...c.matchAll(/class="case-check__opt"( data-correct)?/g)].findIndex((m) => m[1]));
    assert.ok(new Set(spots).size > 1, `${slug}: the right answer sits in position ${spots[0] + 1} in every check`);
    assert.ok(src.indexOf('data-chapter="check"') < src.indexOf('data-chapter="takeaway"'), `${slug}: Check yourself must come before the takeaway`);
  }
  assert.deepEqual(scheduled, [], `scheduled cases without checks fail this test the day they go live: ${scheduled.join(', ')}`);
  assert.ok(without.length <= STILL_WITHOUT, `${without.length} live cases have no checks; the limit is ${STILL_WITHOUT}`);
});

test('the right answer does not give itself away by its length', () => {
  const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&\w+;/g, '_').trim().length;
  for (const { slug, src } of all) {
    for (const check of src.split('<div class="case-check" ').slice(1)) {
      const opts = [...check.split('\n</div>')[0].matchAll(/class="case-check__opt"( data-correct)?>([\s\S]*?)<\/button>/g)];
      const right = text(opts.find((o) => o[1])[2]);
      const longest = Math.max(...opts.filter((o) => !o[1]).map((o) => text(o[2])));
      assert.ok(right <= longest + 25, `${slug}: "${opts.find((o) => o[1])[2]}" is ${right - longest} characters longer than any other option`);
    }
  }
});
