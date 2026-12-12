import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../../src/cases/', import.meta.url);
const stories = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
  .map((d) => ({ slug: d.name, src: readFileSync(new URL(`${d.name}/index.njk`, dir), 'utf8') }))
  .filter((c) => /^story: true$/m.test(c.src));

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
