import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-stop-button-that-kept-reading.js');
const { text, tokens, chunks, streamMs } = m.model();
const at40 = m.stopTime(chunks, 0.4);

test("the book's model: 4,150 characters, 817 tokens, 232 chunks, 9.4 s", () => {
  assert.deepEqual([text.length, tokens.length, chunks.length, (streamMs / 1000).toFixed(1)], [4150, 817, 232, '9.4']);
  assert.equal(at40, 3869);
});

test('Stop at 40% that only hides: 498 tokens and 12,535 bytes after Stop, open to the end', () => {
  const r = m.readAnswer(chunks, at40, 'hide');
  assert.deepEqual([r.shownTokens, r.tokensAfterStop, r.bytesAfterStop, r.openUntil, r.serverTokensAfterStop], [319, 498, 12535, streamMs, 498]);
  assert.deepEqual(m.stopAt(chunks, at40, false), { tokensAfterStop: 498, bytesAfterStop: 12535 });
});

test('Stop at 40% that aborts: 0 after Stop, same text on screen, closed at Stop', () => {
  const r = m.readAnswer(chunks, at40, 'abort');
  const hidden = m.readAnswer(chunks, at40, 'hide');
  assert.deepEqual([r.tokensAfterStop, r.bytesAfterStop, r.openUntil, r.serverTokensAfterStop], [0, 0, at40, 0]);
  assert.equal(r.shown, hidden.shown);
  assert.deepEqual(m.stopAt(chunks, at40, true), { tokensAfterStop: 0, bytesAfterStop: 0 });
});

test('aborting in the browser alone leaves the server reading 498 tokens from the model', () => {
  assert.equal(m.readAnswer(chunks, at40, 'abort', false).serverTokensAfterStop, 498);
});

test('earlier Stop wastes more: 672 tokens at 20%, 158 at 80%', () => {
  const late = (s) => m.readAnswer(chunks, m.stopTime(chunks, s), 'hide').tokensAfterStop;
  assert.deepEqual(m.SHARES.map(late), [672, 498, 308, 158]);
});
