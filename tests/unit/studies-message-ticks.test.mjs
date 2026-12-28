import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, ticks } from '../../src/assets/js/studies/message-ticks-sim.mjs';

const sent = (s) => s.outbox.map(ticks);
const got = (s) => s.friend.map((m) => m.text);

test('a message goes clock, sent, delivered, read', () => {
  assert.deepEqual(sent(run(['signal:off', 'send:hi'])), ['clock']);
  assert.deepEqual(sent(run(['friend:off', 'send:hi'])), ['sent']);
  assert.deepEqual(sent(run(['send:hi'])), ['delivered']);
  assert.deepEqual(sent(run(['send:hi', 'read'])), ['read']);
});

test('offline messages arrive once each, in the order typed', () => {
  const s = run(['signal:off', 'send:one', 'send:two', 'send:three', 'signal:on']);
  assert.deepEqual(got(s), ['one', 'two', 'three']);
  assert.deepEqual(sent(s), ['delivered', 'delivered', 'delivered']);
});

test('a lost reply leaves a clock although the friend has the message', () => {
  const s = run(['lose', 'send:hi']);
  assert.deepEqual(got(s), ['hi']);
  assert.deepEqual(sent(s), ['clock']);
});

test('retrying with the same id sends nothing twice', () => {
  const s = run(['lose', 'send:hi', 'retry']);
  assert.deepEqual(got(s), ['hi']);
  assert.deepEqual(sent(s), ['delivered']);
});

test('retrying with a new id shows the friend two copies', () => {
  assert.deepEqual(got(run(['sameid:off', 'lose', 'send:hi', 'retry'])), ['hi', 'hi']);
});

test('nothing overtakes a message still waiting', () => {
  const s = run(['lose', 'send:one', 'signal:off', 'send:two', 'signal:on']);
  assert.deepEqual(got(s), ['one', 'two']);
});

test('messages held for an offline friend arrive when they return', () => {
  const s = run(['friend:off', 'send:hi', 'friend:on']);
  assert.deepEqual(got(s), ['hi']);
  assert.deepEqual(sent(s), ['delivered']);
});

test('reset starts the story again', () => {
  assert.deepEqual(got(run(['send:old', 'reset', 'send:new'])), ['new']);
});

test('a first try keeps its own id even with same id off', () => {
  assert.deepEqual(got(run(['sameid:off', 'lose', 'send:hi', 'sameid:on', 'retry'])), ['hi']);
});

test('her phone learns nothing new without signal', () => {
  assert.deepEqual(sent(run(['send:hi', 'signal:off', 'read'])), ['delivered']);
  assert.deepEqual(sent(run(['send:hi', 'signal:off', 'read', 'signal:on'])), ['read']);
  assert.deepEqual(sent(run(['friend:off', 'send:hi', 'signal:off', 'friend:on'])), ['sent']);
  assert.deepEqual(sent(run(['friend:off', 'send:hi', 'signal:off', 'friend:on', 'signal:on'])), ['delivered']);
});

test('a phone that is off reads nothing', () => {
  assert.deepEqual(sent(run(['send:hi', 'friend:off', 'read'])), ['delivered']);
});

test('the closing instructions on the page give two copies', () => {
  assert.deepEqual(got(run(['signal:off', 'send:hi', 'lose', 'sameid:off', 'signal:on', 'retry'])), ['hi', 'hi']);
});
