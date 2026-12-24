import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, addDays, readSaved, DAYS } from '../../src/assets/js/plan/two-weeks.mjs';

const track = (id, n) => ({ id, label: id.toUpperCase(), cases: Array.from({ length: n }, (_, i) => ({ slug: `${id}-${i + 1}`, title: `${id} ${i + 1}` })) });
const cases = (plan) => plan.days.flatMap((d) => d.tasks.filter((t) => t.kind === 'case').map((t) => t.slug));

describe('buildPlan', () => {
  it('makes fourteen dated days from the start date', () => {
    const plan = buildPlan({ tracks: [track('a', 5)], start: '2026-12-30', level: 'mid' });
    assert.equal(plan.days.length, DAYS);
    assert.deepEqual([plan.days[0].date, plan.days[2].date, plan.days[13].date], ['2026-12-30', '2027-01-01', '2027-01-12']);
  });

  it('keeps each track in its path order and alternates between tracks', () => {
    const plan = buildPlan({ tracks: [track('a', 3), track('b', 2)], start: '2027-01-04', level: 'mid' });
    assert.deepEqual(cases(plan), ['a-1', 'b-1', 'a-2', 'b-2', 'a-3']);
  });

  it('keeps day 7 for review and day 14 for cheat sheets and a timed quiz', () => {
    const plan = buildPlan({ tracks: [track('a', 40)], start: '2027-01-04', level: 'staff' });
    assert.ok(plan.days[6].tasks.every((t) => t.kind !== 'case'));
    assert.ok(plan.days[6].tasks.some((t) => t.href === '/review/'));
    assert.ok(plan.days[13].tasks.some((t) => t.href === '/tracks/a/cheatsheet/'));
    assert.ok(plan.days[13].tasks.some((t) => t.href === '/quiz/?t=a&l=staff&n=10&m=timed'));
  });

  it('fits at most three cases a day and says how many it left out', () => {
    const plan = buildPlan({ tracks: [track('a', 30), track('b', 30)], start: '2027-01-04', level: 'mid' });
    assert.equal(cases(plan).length, 36);
    assert.equal(plan.skipped, 24);
    assert.ok(plan.days.every((d) => d.tasks.filter((t) => t.kind === 'case').length <= 3));
  });

  it('gives every day something to do, and each a quiz on that day\'s tracks', () => {
    const plan = buildPlan({ tracks: [track('a', 2), track('b', 1)], start: '2027-01-04', level: 'junior' });
    assert.ok(plan.days.every((d) => d.tasks.length));
    assert.ok(plan.days[0].tasks.some((t) => t.href === '/quiz/?t=a&l=junior&n=5&m=learn'));
    assert.ok(plan.days[1].tasks.some((t) => t.href === '/quiz/?t=b&l=junior&n=5&m=learn'));
  });

  it('gives each task an id that stays the same for the same choices', () => {
    const one = buildPlan({ tracks: [track('a', 4)], start: '2027-01-04', level: 'mid' });
    const two = buildPlan({ tracks: [track('a', 4)], start: '2027-01-04', level: 'mid' });
    const ids = one.days.flatMap((d) => d.tasks.map((t) => t.id));
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual(ids, two.days.flatMap((d) => d.tasks.map((t) => t.id)));
  });
});

describe('addDays', () => {
  it('crosses months and a clock change without drifting', () => {
    assert.equal(addDays('2027-03-27', 2), '2027-03-29');
    assert.equal(addDays('2027-02-27', 2), '2027-03-01');
  });
});

describe('readSaved', () => {
  it('reads a saved plan and refuses anything else', () => {
    const ok = { v: 1, start: '2027-01-04', tracks: ['a'], level: 'mid', done: ['1-0'] };
    assert.deepEqual(readSaved(JSON.stringify(ok)), ok);
    for (const bad of [null, '', '{', '{"v":2}', JSON.stringify({ ...ok, start: 'soon' }), JSON.stringify({ ...ok, tracks: 'a' }), JSON.stringify({ ...ok, level: 'boss' })]) {
      assert.equal(readSaved(bad), null, String(bad));
    }
  });
});
