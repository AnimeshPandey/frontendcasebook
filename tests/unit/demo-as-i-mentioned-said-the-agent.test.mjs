import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/as-i-mentioned-said-the-agent.js');
const [KEPT, RECEIVED, PLAYED] = m.HISTORIES;
const row = (h) => { const s = m.afterStops(h); return [s.stops, s.average.toFixed(1), s.most, s.tenOrMore]; };

test("the book's 1,000 turns: 316 stops; 14.9, 12.4 and 0.0 unheard words on average", () => {
  assert.deepEqual(row(KEPT), [316, '14.9', 47, 193]);
  assert.deepEqual(row(RECEIVED), [316, '12.4', 35, 179]);
  assert.deepEqual(row(PLAYED), [316, '0.0', 0, 0]);
});

test("Ulrich's call: 40 words, cut in at 2.6 s, ducked at 2.75 s, stopped at 3.1 s", () => {
  assert.equal(m.WORDS.length, 40);
  const r = m.callAfterStop(m.CALL, PLAYED);
  assert.deepEqual([r.duckAt, r.stopAt, r.heard, r.received], [2750, 3100, 8, 32]);
});

test('history after the stop: 40, 32 and 8 words; audio_end_ms none, 12400 and 3100', () => {
  const rs = m.HISTORIES.map((h) => m.callAfterStop(m.CALL, h));
  assert.deepEqual(rs.map((r) => [r.kept, r.unheard, r.audioEndMs]), [[40, 32, null], [32, 24, 12400], [8, 0, 3100]]);
  assert.equal(rs[2].text, 'Sure, I can help you move your contract.');
});

test('only the history cut at the audio played stops the agent saying "As I mentioned"', () => {
  const said = m.HISTORIES.map((h) => m.nextReply(m.callAfterStop(m.CALL, h).text).includes('As I mentioned'));
  assert.deepEqual(said, [true, true, false]);
});
