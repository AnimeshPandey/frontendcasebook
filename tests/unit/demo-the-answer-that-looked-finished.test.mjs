import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-answer-that-looked-finished.js');
const first = (limit) => m.agentRun(1, 0, limit);
const read = (run, panel) => run.reduce(panel, m.newPanel());

test('the scripted answer: 94 tokens and 7 steps, and step 4 ends on token 60', () => {
  assert.equal(m.TOKENS.length, 94);
  assert.equal(m.STEPS.length, 7);
  assert.ok(m.TOKENS.slice(0, 60).join('').endsWith("4. Point the app's database setting at the new server."));
});

test('at 60 tokens both panels read the same 64 events; only the fixed one says cut off', () => {
  const run = first(60);
  assert.equal(run.length, 64);
  assert.deepEqual(run.at(-2).metadata, { [m.KEY]: 'max_tokens' });
  const broken = read(run, m.brokenPanel);
  const fixed = read(run, m.fixedPanel);
  assert.deepEqual([broken.state, m.wholeSteps(broken.text), broken.text.endsWith('.')], ['complete', 4, true]);
  assert.deepEqual([fixed.state, m.wholeSteps(fixed.text)], ['cut-off', 4]);
});

test('one Continue brings steps 5 to 7 in a 38-event run, ending with end_turn', () => {
  const { panel, runs } = m.askUntilDone(60);
  assert.deepEqual(runs.map((r) => r.length), [64, 38]);
  assert.deepEqual([panel.state, panel.parts, panel.text === m.ANSWER, panel.metadata[m.KEY]], ['complete', 2, true, 'end_turn']);
});

test('30 tokens: cut mid-sentence, broken still complete, fixed needs 4 parts; 120: 1 part', () => {
  assert.deepEqual([read(first(30), m.brokenPanel).state, m.wholeSteps(read(first(30), m.brokenPanel).text)], ['complete', 1]);
  assert.equal(m.askUntilDone(30).runs.length, 4);
  assert.deepEqual([m.askUntilDone(120).runs.length, read(first(120), m.fixedPanel).state], [1, 'complete']);
});

test('only end_turn means finished; an unknown or missing stop reason is unknown', () => {
  assert.deepEqual(['end_turn', 'max_tokens', 'model_context_window_exceeded', 'refusal', undefined].map(m.ending), ['complete', 'cut-off', 'cut-off', 'unknown', 'unknown']);
});
