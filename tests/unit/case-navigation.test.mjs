import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { caseNav, liveCases, liveCaseCount, hubGridCases } = require(path.join(ROOT, 'lib/case-navigation.js'));
const { trackPaths } = require(path.join(ROOT, 'lib/track-paths.js'));
const pathOf = (track) => trackPaths()[track].map((e) => e.case.slug);

describe('case-navigation', () => {
  it('exports live case count', () => {
    assert.ok(liveCaseCount >= 31);
    assert.equal(liveCases.length, liveCaseCount);
  });

  it('home grid takes one case per topic in turn, in order within a topic, upcoming last', () => {
    const live = hubGridCases.slice(0, liveCaseCount);
    const topics = new Set(liveCases.map((c) => c.track));
    assert.ok(live.every((c) => c.status === 'live'));
    assert.equal(new Set(hubGridCases).size, hubGridCases.length);
    assert.equal(new Set(live.slice(0, topics.size).map((c) => c.track)).size, topics.size);
    topics.forEach((t) => assert.deepEqual(live.filter((c) => c.track === t), liveCases.filter((c) => c.track === t)));
  });

  it('returns null for unknown slug', () => {
    assert.equal(caseNav('not-a-real-slug-xyz'), null);
  });

  it('returns nav for the first case in a track', () => {
    const first = liveCases.find((c) => c.track === 'javascript').slug;
    const nav = caseNav(first);
    assert.ok(nav);
    assert.equal(nav.current.slug, first);
    assert.ok(nav.next);
    assert.equal(nav.trackIndex, pathOf('javascript').indexOf(first) + 1);
    assert.ok(nav.trackTotal >= 1);
    assert.ok(nav.liveTotal === liveCaseCount);
    assert.match(nav.trackLabel, /Javascript/i);
  });

  it('next and previous in a track follow its reading path', () => {
    for (const track of Object.keys(trackPaths())) {
      const order = pathOf(track);
      order.forEach((slug, i) => {
        const nav = caseNav(slug);
        assert.equal(nav.trackIndex, i + 1, slug);
        if (order[i + 1]) assert.equal(nav.next.slug, order[i + 1], slug);
        if (i > 0) assert.equal(nav.prev.slug, order[i - 1], slug);
      });
    }
  });

  it('wraps next when last in track', () => {
    const byTrack = {};
    for (const c of liveCases) {
      if (!byTrack[c.track]) byTrack[c.track] = [];
      byTrack[c.track].push(c);
    }
    const track = Object.keys(byTrack).find((t) => byTrack[t].length === 1);
    if (!track) return;
    const nav = caseNav(byTrack[track][0].slug);
    assert.ok(nav.next);
    assert.notEqual(nav.next.slug, nav.current.slug);
  });

  it('every live case has next and valid href', () => {
    for (const c of liveCases) {
      const nav = caseNav(c.slug);
      assert.ok(nav, c.slug);
      assert.ok(nav.next, `${c.slug} next`);
      assert.match(nav.next.href, /^\/[a-z0-9-]+\/$/);
    }
  });
});
