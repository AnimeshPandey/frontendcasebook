import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offline } from '../../scripts/content/eval-drafts.mjs';
import { validateDraft } from '../../scripts/content/lib/validate-draft.mjs';

test('the eval set passes and every seeded bad draft is rejected', () => {
  const r = offline();
  for (const row of r.rows) {
    assert.deepEqual(row.goldProblems, [], `${row.slug} known-good answer rejected`);
    assert.deepEqual([...row.missed, ...row.missedChecks], [], `${row.slug} seeded faults let through`);
  }
});

test('an empty draft names every missing chapter', () => {
  assert.equal(validateDraft({ chapters: [] }).length, 5);
});

test('a known-good draft applied to a scaffolded case.md renders back unchanged', async () => {
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const t = await import('../../scripts/lib/scaffold-templates.mjs');
  const { applyDraftToMd } = await import('../../scripts/content/lib/case-patch.mjs');
  const { caseDraft } = await import('../../scripts/content/lib/case-source.mjs');
  const { renderMd, caseHtml } = require('../../lib/case-source.js');
  const entry = t.buildManifestEntry({ slug: 't-case', title: 'T', track: 'react', tier: 'free', wave: 2, readMin: 10, principle: 'P', demoType: 'toggle', storyType: 'generic', flagship: false });
  const gold = caseDraft(caseHtml('fetch-race-abort'));
  const { md, skipped } = applyDraftToMd(t.buildCaseMd(entry, require('../../src/_data/blueprints.json').case), gold);
  assert.deepEqual(skipped, []);
  const same = (d) => JSON.stringify(d).replaceAll('&quot;', '\\"');
  assert.equal(same(caseDraft(renderMd(md))), same(gold));
});
