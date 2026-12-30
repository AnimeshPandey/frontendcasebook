/* Sorts every case, guide, book chapter and drill into one topic for /map/.
   An item named in the table goes there; otherwise its track, book part, guide area or drill topic decides. */
const table = require('../src/_data/topicMap.json');
const manifest = require('../src/_data/manifest.json');
const chapters = require('../src/_data/fdm/chapters.json');

const topics = table.areas.flatMap((area) => area.topics);
const index = (key) => new Map(topics.flatMap((t) => (t[key] || []).map((v) => [v, t.id])));
const by = Object.fromEntries(['cases', 'guides', 'drills', 'tracks', 'parts', 'guideAreas', 'drillTopics'].map((k) => [k, index(k)]));

const topicOf = {
  case: (c) => by.cases.get(c.slug) || by.tracks.get(c.track),
  chapter: (c) => by.parts.get(c.part),
  guide: (g) => by.guides.get(g.slug) || by.guideAreas.get(g.area) || (g.area === 'frontend' ? undefined : by.guideAreas.get('backend')),
  drill: (d) => by.drills.get(d.slug) || by.drillTopics.get(d.topic),
};

const list = (data) => (Array.isArray(data) ? data : data.chapters);

function items(guides = [], drills = []) {
  return [
    ...manifest.cases.filter((c) => c.status === 'live').map((c) => ({ kind: 'case', slug: c.slug, track: c.track, title: c.title, url: `/${c.slug}/` })),
    ...list(chapters).map((c) => ({ kind: 'chapter', slug: c.slug, part: c.part, level: c.level, title: c.title, url: `/book/${c.slug}/` })),
    ...guides.map((g) => ({ kind: 'guide', slug: g.slug, area: g.area, title: g.title, url: g.url })),
    ...drills.map((d) => ({ kind: 'drill', slug: d.slug, topic: d.topic, title: d.title, url: d.url })),
  ];
}

const KINDS = { case: 'Cases', guide: 'Guides', chapter: 'Book chapters', drill: 'Drills' };

function topicMap(guides, drills) {
  const all = items(guides, drills);
  const unmapped = all.filter((item) => !topicOf[item.kind](item));
  const areas = table.areas.map((area) => ({
    ...area,
    topics: area.topics.map((topic) => {
      const mine = all.filter((item) => topicOf[item.kind](item) === topic.id);
      return {
        id: topic.id,
        title: topic.title,
        count: mine.length,
        groups: Object.entries(KINDS).map(([kind, label]) => ({ kind, label, items: mine.filter((item) => item.kind === kind) })).filter((g) => g.items.length),
      };
    }).filter((topic) => topic.count),
  })).filter((area) => area.topics.length);
  return { areas, unmapped, total: all.length };
}

module.exports = { topicMap, topicOf, items, table };
