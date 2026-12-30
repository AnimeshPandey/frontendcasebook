import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { topicMap, table } = require('../../lib/topic-map.js');
const root = new URL('../../src/', import.meta.url);
const front = (file, key) => (fs.readFileSync(file, 'utf8').match(new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, 'm')) || [])[1];

const guides = fs.readdirSync(new URL('guides/', root), { withFileTypes: true }).filter((d) => d.isDirectory())
  .flatMap((d) => fs.readdirSync(new URL(`guides/${d.name}/`, root)).filter((f) => f.endsWith('.md'))
    .map((f) => ({ slug: f.slice(0, -3), area: front(new URL(`guides/${d.name}/${f}`, root), 'area') || d.name, title: f, url: `/guides/${d.name}/${f.slice(0, -3)}/` })));
const drills = fs.readdirSync(new URL('drills/', root)).filter((slug) => fs.existsSync(new URL(`drills/${slug}/index.md`, root)))
  .map((slug) => ({ slug, topic: front(new URL(`drills/${slug}/index.md`, root), 'topic'), title: slug, url: `/drills/${slug}/` }));
const topics = table.areas.flatMap((a) => a.topics);

test('every case, guide, chapter and drill has a topic on the map', () => {
  const map = topicMap(guides, drills);
  assert.deepEqual(map.unmapped.map((i) => `${i.kind} ${i.slug}`), [], 'add these, or their track, part or area, to src/_data/topicMap.json');
  const shown = map.areas.flatMap((a) => a.topics).flatMap((t) => t.groups).flatMap((g) => g.items).length;
  assert.equal(shown, map.total);
});

test('the topic table names each thing once and only things that exist', () => {
  assert.equal(new Set(topics.map((t) => t.id)).size, topics.length, 'topic ids');
  for (const key of ['cases', 'guides', 'drills', 'tracks', 'parts', 'guideAreas', 'drillTopics']) {
    const named = topics.flatMap((t) => t[key] || []);
    assert.deepEqual(named.filter((v, i) => named.indexOf(v) !== i), [], `${key} named twice`);
  }
  const has = (list, key) => new Set(list.map((x) => x[key]));
  for (const [key, known] of [['guides', has(guides, 'slug')], ['drills', has(drills, 'slug')]]) {
    assert.deepEqual(topics.flatMap((t) => t[key] || []).filter((v) => !known.has(v)), [], `${key} that do not exist`);
  }
});
