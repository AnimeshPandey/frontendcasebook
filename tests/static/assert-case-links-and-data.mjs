import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { cases } = createRequire(import.meta.url)(path.join(ROOT, 'src/_data/manifest.json'));
const live = new Set(cases.filter((c) => c.status === 'live').map((c) => c.slug));
let links = 0;

for (const slug of live) {
  const html = fs.readFileSync(path.join(ROOT, '_site', slug, 'index.html'), 'utf8');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length, `${slug}: no structured data`);
  for (const [, json] of blocks) {
    JSON.parse(json);
    assert.ok(!/&(#\d+|amp|quot|lt|gt);/.test(json), `${slug}: HTML entity inside structured data`);
  }
  const related = html.match(/aria-label="Related cases"[\s\S]*?<\/section>/);
  const to = related ? [...related[0].matchAll(/href="\/([a-z0-9-]+)\/"/g)].map((m) => m[1]) : [];
  assert.equal(new Set(to).size, to.length, `${slug}: repeated related case`);
  for (const t of to) assert.ok(live.has(t) && t !== slug, `${slug}: bad related case ${t}`);
  links += to.length;
}
assert.ok(links > live.size, 'fewer related links than live cases');
console.log(`case links and data: ${live.size} cases, ${links} related links, structured data clean`);
