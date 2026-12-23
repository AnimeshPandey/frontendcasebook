import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { agentRun, failingRun, newestBubble, byId, finish, misplaced, score } = await import('../../src/assets/js/demos/half-a-reply-inside-the-tool-call.js');

test('one run of 66 events: 55 of the 109-character first reply land in the tool call', () => {
  const events = agentRun();
  assert.equal(events.length, 66);
  assert.equal(misplaced(newestBubble(events)), 55);
  assert.equal(byId(events).messages[0].content.length, 109);
  assert.deepEqual([score('broken', events).json, score('fixed', events).json], [false, true]);
});

test('matched by id: nothing misplaced, the arguments parse, the run succeeds', () => {
  const c = finish(byId(agentRun()));
  assert.equal(c.status, 'succeeded');
  assert.deepEqual(JSON.parse(c.toolCalls[0].args), { diet: 'vegetarian', maxMinutes: 30 });
  assert.equal(c.toolCalls[0].parent, 'msg-1');
});

test('RUN_ERROR after 39 events: newest bubble keeps running, by id fails and keeps 30 characters', () => {
  const events = failingRun();
  assert.equal(events.length - 1, 39);
  assert.equal(newestBubble(events).status, 'running');
  assert.deepEqual([score('fixed', events).status, score('fixed', events).lastChars], ['failed', 30]);
});

test('a stream that stops is truncated; broken rules and malformed ids are rejected; unknown types dropped', () => {
  assert.equal(finish(byId(agentRun().slice(0, 20))).status, 'truncated');
  assert.equal(newestBubble(agentRun().slice(0, 20)).status, 'running');
  const R = { type: 'RUN_STARTED', threadId: 't', runId: 'r' };
  assert.match(byId([R, { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm', delta: 'x' }]).violation, /not open/);
  assert.match(byId([R, { type: 'TEXT_MESSAGE_START', messageId: 3 }]).violation, /must be a string/);
  const newer = byId([R, { type: 'TEXT_MESSAGE_TRANSLATION', messageId: 'm' }, { type: 'RUN_FINISHED', threadId: 't', runId: 'r' }]);
  assert.deepEqual([newer.status, newer.warnings.length], ['succeeded', 1]);
});
