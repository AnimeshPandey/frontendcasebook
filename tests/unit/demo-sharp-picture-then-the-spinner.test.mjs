import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { makeTrace, simulate, summarize, score, ruleFor, explain, DEMO_SEED, DROP_S } = await import('../../src/assets/js/demos/sharp-picture-then-the-spinner.js');
const play = (mode, cap, max) => simulate(makeTrace(DEMO_SEED), ruleFor(mode, cap), max);

test('the book totals: 18 stalls against 0 with 60 s, 93 against 188 with 12 s', () => {
  assert.deepEqual(score('broken', 'vod'), { stalls: 18, kbps: 1991, switches: '10.4' });
  assert.deepEqual(score('fixed', 'vod'), { stalls: 0, kbps: 2452, switches: '28.8' });
  assert.deepEqual([score('broken', 'live').stalls, score('fixed', 'live').stalls], [93, 188]);
});

test('network 69 drops after 15 s for over a minute', () => {
  const t = makeTrace(DEMO_SEED);
  assert.ok(t.slice(0, DROP_S).every((k) => k > 3000) && t.slice(DROP_S, 88).every((k) => k < 1000));
});

test('last-download rule: segment 8 at 3000 kbps with 13.4 s buffered stalls at 0:28 for 5.7 s', () => {
  const p = play('broken', 'vod', 60);
  const seg = p.segments[7];
  assert.deepEqual([seg.kbps, seg.bufferS, Math.round(seg.measured), (seg.end - seg.start) / 10], [3000, 13.4, 4444, 19.2]);
  assert.deepEqual([p.stalls[0].at, p.stalls[0].segment.number], [28, 8]);
  assert.deepEqual(summarize(p), { stalls: 1, stallS: 5.7, kbps: 1819, switches: 8, wallS: 306 });
  assert.equal(p.bitrates[1], 3000);
});

test('buffer rule: six 400 kbps segments in 2.1 s, 45.3 s buffered at the drop, no stall', () => {
  const p = play('fixed', 'vod', 60);
  assert.deepEqual([p.bitrates.slice(0, 7).join(), p.segments[5].end / 10, p.history[DROP_S - 1].buffer], ['400,400,400,400,400,400,800', 2.1, 45.3]);
  assert.deepEqual([summarize(p).stalls, summarize(p).kbps, summarize(p).switches], [0, 2188, 27]);
  assert.match(explain('fixed', 'vod', p).text, /^No stalls\. Mean bitrate 2188 kbps/);
});

test('with 12 s the buffer rule fetches 6000 kbps at 11.9 s buffered and stalls at 0:24', () => {
  const p = play('fixed', 'live', 12);
  assert.deepEqual([p.stalls.length, p.stalls[0].at, p.stalls[0].segment.kbps, p.stalls[0].segment.bufferS], [2, 24, 6000, 11.9]);
});
