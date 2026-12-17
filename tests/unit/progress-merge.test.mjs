import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mergeProgress } from '../../lib/progress-merge.mjs';

const EMPTY = { casesStarted: [], casesCompleted: [], milestones: [], confettiSeenSlugs: [], caseProgress: {}, lastSlug: null };

describe('mergeProgress', () => {
  it('keeps everything read on either device', () => {
    const merged = mergeProgress(
      { casesStarted: ['a', 'b'], casesCompleted: ['a'], milestones: ['first-case-completed'] },
      { casesStarted: ['b', 'c'], casesCompleted: ['c'], confettiSeenSlugs: ['c'] },
    );
    assert.deepEqual(merged.casesStarted, ['a', 'b', 'c']);
    assert.deepEqual(merged.casesCompleted, ['a', 'c']);
    assert.deepEqual(merged.milestones, ['first-case-completed']);
    assert.deepEqual(merged.confettiSeenSlugs, ['c']);
  });

  it('takes the later reading position and the later completion, whichever side they are on', () => {
    const phone = { caseProgress: { a: { chapter: 'demo', pct: 0.6, at: 200 } } };
    const laptop = { caseProgress: { a: { chapter: 'hook', pct: 0.1, at: 100, completedAt: '2026-12-01T00:00:00.000Z' } } };
    const expected = { a: { chapter: 'demo', pct: 0.6, at: 200, completedAt: '2026-12-01T00:00:00.000Z' } };
    assert.deepEqual(mergeProgress(phone, laptop).caseProgress, expected);
    assert.deepEqual(mergeProgress(laptop, phone).caseProgress, expected);
  });

  it('continues the case read last, not the one on the device opened last', () => {
    const phone = { lastSlug: 'a', caseProgress: { a: { at: 200 } } };
    const laptop = { lastSlug: 'b', caseProgress: { b: { at: 100 } } };
    assert.equal(mergeProgress(laptop, phone).lastSlug, 'a');
    assert.equal(mergeProgress({ lastSlug: null }, laptop).lastSlug, 'b');
  });

  it('settles: merging the result again changes nothing', () => {
    const a = { casesStarted: ['a'], lastSlug: 'a', caseProgress: { a: { chapter: 'hook', pct: 0, at: 5 } } };
    const b = { casesStarted: ['b'], lastSlug: 'b', caseProgress: { b: { chapter: 'demo', pct: 1, at: 9 } } };
    const once = mergeProgress(a, b);
    assert.deepEqual(mergeProgress(once, b), once);
    assert.deepEqual(mergeProgress(once), once);
  });

  it('drops settings and anything that is not progress', () => {
    for (const bad of [undefined, null, 4, 'x', [], {}]) assert.deepEqual(mergeProgress(bad, bad), EMPTY);
    assert.deepEqual(mergeProgress({
      tone: 'staff',
      caseyIntensity: 'off',
      casesStarted: ['ok', '<img>', 7, 'x'.repeat(81)],
      casesCompleted: 'ok',
      lastSlug: '../admin',
      caseProgress: JSON.parse('{"__proto__":{"at":1},"constructor":{"at":1},"ok":{"pct":9,"at":"now","chapter":"<b>","completedAt":"soon"}}'),
    }), { ...EMPTY, casesStarted: ['ok'], caseProgress: { constructor: { at: 1 }, ok: { pct: 1 } } });
  });

  it('stops growing at 1,000 cases', () => {
    const many = (from) => Array.from({ length: 900 }, (_, i) => `case-${from + i}`);
    const side = (from) => ({ casesStarted: many(from), caseProgress: Object.fromEntries(many(from).map((s) => [s, { at: 1 }])) });
    const merged = mergeProgress(side(0), side(900));
    assert.equal(merged.casesStarted.length, 1000);
    assert.equal(Object.keys(merged.caseProgress).length, 1000);
  });
});
