import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { orderPath, trackPaths, takeaways } = require('../../lib/track-paths.js');
const manifest = require('../../src/_data/manifest.json');
const chapters = require('../../src/_data/fdm/chapters.json');

const ch = (num, level, buildsOn = []) => ({ num, level, buildsOn, title: `Chapter ${num}` });
const kase = (slug, chapter, extra = {}) => ({ slug, title: slug, track: 't', status: 'live', tier: 'free', publishedAt: '2026-01-01', chapter, ...extra });

describe('orderPath', () => {
  const book = [ch('01', 'L3'), ch('02', 'L5'), ch('03', 'L3', ['02']), ch('04', 'L4', ['03'])];
  const at = (n) => book.find((c) => c.num === n);
  const order = (cases) => orderPath(cases, (c) => c.chapter, book).map((e) => e.case.slug);

  it('puts lower book levels first', () => {
    assert.deepEqual(order([kase('hard', at('02')), kase('easy', at('01'))]), ['easy', 'hard']);
  });

  it('puts a case after every case its chapter builds on, even a harder one', () => {
    assert.deepEqual(order([kase('needs-02', at('03')), kase('l5', at('02')), kase('l3', at('01'))]), ['l3', 'l5', 'needs-02']);
  });

  it('follows builds-on through more than one step', () => {
    assert.deepEqual(order([kase('d', at('04')), kase('b', at('02'))]), ['b', 'd']);
  });

  it('puts free before Advanced at the same level, then older before newer', () => {
    const got = order([
      kase('pro', at('01'), { tier: 'pro', publishedAt: '2025-01-01' }),
      kase('new', at('01'), { publishedAt: '2026-06-01' }),
      kase('old', at('01'), { publishedAt: '2026-01-01' }),
    ]);
    assert.deepEqual(got, ['old', 'new', 'pro']);
  });

  it('puts cases with no book chapter after those with one', () => {
    assert.deepEqual(order([kase('none', null), kase('l5', at('02'))]), ['l5', 'none']);
  });

});

describe('trackPaths on the real manifest', () => {
  const paths = trackPaths();
  const live = manifest.cases.filter((c) => c.status === 'live');

  it('has every live case once, in its own track, and nothing scheduled', () => {
    const seen = Object.entries(paths).flatMap(([track, list]) => list.map((e) => (assert.equal(e.case.track, track), e.case.slug)));
    assert.equal(seen.length, new Set(seen).size);
    assert.deepEqual([...seen].sort(), live.map((c) => c.slug).sort());
  });

  it('never puts a case before one its chapter builds on', () => {
    const anc = new Map();
    const up = (n) => {
      if (!anc.has(n)) {
        anc.set(n, new Set());
        const c = chapters.find((x) => x.num === n);
        for (const b of (c && c.buildsOn) || []) [b, ...up(b)].forEach((x) => anc.get(n).add(x));
      }
      return anc.get(n);
    };
    for (const list of Object.values(paths)) {
      list.forEach((later, i) => list.slice(i + 1).forEach((e) => {
        if (later.chapter && e.chapter && later.chapter.num !== e.chapter.num) {
          assert.ok(!up(later.chapter.num).has(e.chapter.num), `${e.case.slug} should come before ${later.case.slug}`);
        }
      }));
    }
  });
});

describe('takeaways', () => {
  it('reads each takeaway at every level from a case', () => {
    const got = takeaways('memory-window-summarize');
    assert.equal(got.length, 1);
    assert.match(got[0].junior, /sliding window forgets/);
    assert.match(got[0].mid, /Summarise older messages/);
    assert.match(got[0].staff, /let them edit it/);
  });

  it('finds at least one takeaway in every live case', () => {
    for (const c of manifest.cases.filter((x) => x.status === 'live')) {
      const got = takeaways(c.slug);
      assert.ok(got.length && got.every((t) => t.junior && t.mid && t.staff), c.slug);
    }
  });
});

describe('agentPath', () => {
  const { agentPath } = require('../../lib/track-paths.js');
  const data = require('../../src/_data/agent-path.json');
  const bySlug = new Map(manifest.cases.map((c) => [c.slug, c]));

  it('names only cases that exist', () => {
    for (const s of data.stages) for (const c of s.cases) {
      assert.ok(bySlug.has(c.slug), c.slug);
      if (c.also) assert.ok(bySlug.has(c.also), c.also);
    }
  });

  it('shows live cases only, numbered from 1 without gaps, stages in order', () => {
    const got = agentPath();
    const rows = got.flatMap((s) => s.cases);
    assert.ok(rows.length >= 12);
    assert.ok(rows.every((r) => bySlug.get(r.slug).status === 'live'));
    assert.deepEqual(rows.map((r) => r.n), rows.map((_, i) => i + 1));
    assert.deepEqual(got.map((s) => s.name), data.stages.filter((s) => s.cases.some((c) => bySlug.get(c.slug).status === 'live')).map((s) => s.name));
    const hidden = data.stages.flatMap((s) => s.cases).filter((c) => bySlug.get(c.slug).status !== 'live').map((c) => c.slug);
    assert.ok(hidden.every((s) => !rows.some((r) => r.slug === s)));
  });

  it('drops an "also" link to a case that is not live', () => {
    for (const r of agentPath().flatMap((s) => s.cases)) if (r.also) assert.equal(bySlug.get(r.also.slug).status, 'live');
  });

  it('puts each agent challenge beside one stage, and names only real challenges', () => {
    const list = require('../../src/_data/challengeList.js');
    const known = new Set(list.map((c) => c.slug));
    for (const s of data.stages) if (s.challenge) assert.ok(known.has(s.challenge), s.challenge);
    const got = agentPath();
    for (const s of got) {
      assert.equal(s.challenge?.slug ?? null, data.stages.find((d) => d.name === s.name).challenge ?? null, s.name);
      if (s.challenge) assert.ok(s.challenge.title && s.challenge.url && s.challenge.minutes, s.name);
    }
    const agentOnes = list.filter((c) => c.area.startsWith('Agentic AI')).map((c) => c.slug).sort();
    assert.deepEqual(got.filter((s) => s.challenge).map((s) => s.challenge.slug).sort(), agentOnes);
  });
});
