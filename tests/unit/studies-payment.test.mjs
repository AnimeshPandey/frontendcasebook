import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../../src/assets/js/studies/payment-sim.mjs';

const seen = (...actions) => {
  const s = run(actions);
  return { screen: s.screen, charges: s.charges.length };
};

test('a payment with nothing wrong is paid once', () => {
  assert.deepEqual(seen('pay'), { screen: 'paid', charges: 1 });
});

test('a lost reply reads as failed although the money left, and a second tap takes it again', () => {
  assert.deepEqual(seen('fault:lost-reply', 'pay'), { screen: 'failed', charges: 1 });
  assert.deepEqual(seen('fault:lost-reply', 'pay', 'fault:none', 'pay'), { screen: 'paid', charges: 2 });
});

test('the same id makes the second tap safe', () => {
  assert.deepEqual(seen('sameid:on', 'fault:lost-reply', 'pay', 'fault:none', 'pay'), { screen: 'paid', charges: 1 });
});

test('a lost request takes nothing, and trying again takes it once', () => {
  assert.deepEqual(seen('fault:lost-request', 'pay'), { screen: 'failed', charges: 0 });
  assert.deepEqual(seen('fault:lost-request', 'pay', 'fault:none', 'pay'), { screen: 'paid', charges: 1 });
});

test('the honest screen says checking and offers no second payment', () => {
  assert.deepEqual(seen('honest:on', 'fault:lost-reply', 'pay', 'fault:none', 'pay'), { screen: 'checking', charges: 1 });
});

test('a saved id finds the answer after the app is closed', () => {
  const lost = ['honest:on', 'sameid:on', 'fault:lost-reply', 'pay', 'close'];
  assert.deepEqual(seen(...lost), { screen: 'closed', charges: 1 });
  assert.deepEqual(seen(...lost, 'fault:none', 'open'), { screen: 'paid', charges: 1 });
});

test('checking with no signal changes nothing', () => {
  assert.deepEqual(seen('honest:on', 'fault:lost-reply', 'pay', 'check'), { screen: 'checking', charges: 1 });
});

test('when the server never got it, checking offers the button again', () => {
  const asked = ['honest:on', 'sameid:on', 'fault:lost-request', 'pay', 'fault:none', 'check'];
  assert.deepEqual(seen(...asked), { screen: 'ready', charges: 0 });
  const s = run([...asked, 'pay']);
  assert.equal(s.screen, 'paid');
  assert.deepEqual(s.charges, ['pay-1']);
});

test('a slow bank is pending until the bank says, not until the phone asks', () => {
  const slow = ['honest:on', 'fault:slow', 'pay'];
  assert.deepEqual(seen(...slow), { screen: 'checking', charges: 1 });
  assert.deepEqual(seen(...slow, 'check'), { screen: 'checking', charges: 1 });
  assert.deepEqual(seen(...slow, 'settle'), { screen: 'checking', charges: 1 });
  assert.deepEqual(seen(...slow, 'settle', 'check'), { screen: 'paid', charges: 1 });
});

test('a refusal takes nothing and the next try is a new attempt', () => {
  assert.deepEqual(seen('sameid:on', 'fault:declined', 'pay'), { screen: 'failed', charges: 0 });
  assert.deepEqual(seen('sameid:on', 'fault:declined', 'pay', 'fault:none', 'pay'), { screen: 'paid', charges: 1 });
});

test('without a saved id, closing forgets the attempt, however honest the screen was', () => {
  for (const honest of [[], ['honest:on']]) {
    assert.deepEqual(seen(...honest, 'fault:lost-reply', 'pay', 'close', 'fault:none', 'open', 'pay'), { screen: 'paid', charges: 2 });
  }
});

test('a paid ticket cannot be paid again, and reset starts over', () => {
  assert.equal(run(['pay', 'pay']).charges.length, 1);
  assert.deepEqual(run(['pay', 'reset']), run([]));
});
