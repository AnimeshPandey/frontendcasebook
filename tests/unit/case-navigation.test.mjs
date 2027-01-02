import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { caseNav, companionIndex, liveCases, liveCaseCount, hubGridCases, TRACK_ORDER } = require(path.join(ROOT, 'lib/case-navigation.js'));
const manifest = require(path.join(ROOT, 'src/_data/manifest.json'));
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

  it('every track with a live case has a place in the reading order', () => {
    assert.deepEqual(Object.keys(trackPaths()).filter((t) => !TRACK_ORDER.includes(t)), []);
    assert.equal(new Set(TRACK_ORDER).size, TRACK_ORDER.length);
  });

  it('only the last case of a track is its end', () => {
    for (const track of Object.keys(trackPaths())) {
      const order = pathOf(track);
      order.forEach((slug, i) => assert.equal(caseNav(slug).trackEnd, i === order.length - 1, slug));
    }
  });

  it('the last case of a track leads into the next track of the reading order', () => {
    const tracks = TRACK_ORDER.filter((t) => trackPaths()[t]);
    tracks.forEach((track, i) => {
      const after = tracks[(i + 1) % tracks.length];
      const nav = caseNav(pathOf(track).at(-1));
      assert.equal(nav.next.slug, pathOf(after)[0], track);
      assert.equal(caseNav(pathOf(after)[0]).prev.slug, nav.current.slug, after);
    });
  });

  it('following Continue visits every live case once', () => {
    const seen = new Set();
    for (let slug = liveCases[0].slug; !seen.has(slug); slug = caseNav(slug).next.slug) seen.add(slug);
    assert.equal(seen.size, liveCaseCount);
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

describe('companionIndex, the case list a case page writes for Casey', () => {
  const slim = (c) => ({ slug: c.slug, title: c.title, track: c.track });

  it('is the page track\'s live cases, in liveCases order, with slug, title and track only', () => {
    for (const c of liveCases) {
      assert.deepEqual(companionIndex(c.track), liveCases.filter((x) => x.track === c.track).map(slim), c.slug);
    }
  });

  it('adds a live related case from another track where liveCases has it, and skips one not live', () => {
    const a = liveCases[0];
    const other = liveCases.find((c) => c.track !== a.track);
    const notLive = manifest.cases.find((c) => c.status !== 'live');
    const index = companionIndex(a.track, [other.slug, notLive.slug]);
    assert.deepEqual(index, liveCases.filter((c) => c.track === a.track || c.slug === other.slug).map(slim));
    assert.ok(!index.some((c) => c.slug === notLive.slug));
  });

  it('stays small: the largest track writes under 10 KB, not the whole list', () => {
    const largest = Math.max(...liveCases.map((c) => JSON.stringify(companionIndex(c.track)).length));
    assert.ok(largest < 10_000, `${largest} bytes`);
  });
});
