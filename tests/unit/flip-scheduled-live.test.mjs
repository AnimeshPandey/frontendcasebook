import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishFrontMatter } from '../../scripts/flip-scheduled-live.mjs';

const draft = `---\nlayout: layouts/case-layout.njk\npermalink: false # DO NOT change by hand\ntitle: "T"\ndescription: "D"\nslug: s\n---\n\n<p>body --- stays</p>\n`;

test('publishing sets the permalink and publishedAt and leaves the body alone', () => {
  const out = publishFrontMatter(draft, '2026-12-12T12:00:00Z');
  assert.match(out, /^permalink: "\/\{\{ slug \}\}\/index\.html"$/m);
  assert.match(out, /^description: "D"\npublishedAt: "2026-12-12T12:00:00Z"$/m);
  assert.ok(out.endsWith('<p>body --- stays</p>\n'));
});

test('publishing an already-live case changes nothing', () => {
  const once = publishFrontMatter(draft, '2026-12-12T12:00:00Z');
  assert.equal(publishFrontMatter(once, '2027-01-01T00:00:00Z'), once);
});
