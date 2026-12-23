import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { attempts, tasks, DEFENSES, POLICIES, defend, policy, tally, trace } = await import('../../src/assets/js/demos/an-are-you-sure-dialog-stopped-no-agents.js');
const as = attempts();
const row = (i) => Object.values(defend(as, DEFENSES[i]));

test("5,000 hijacked agents with only the session: 2,208 actions, $97,519, 2,009 reads", () => {
  assert.deepEqual(row(0), [2009, 2208, 97519, 0]);
  const t = tally(as, DEFENSES[0]);
  assert.deepEqual([t.acts, t.byAgent, t.bySite], [2991, 783, 0]);
  assert.deepEqual(t.kinds.map((k) => k.done), [652, 828, 728]);
});

test('the in-page dialog changes nothing', () => {
  assert.deepEqual(row(1), row(0));
  assert.match(trace(as[1], DEFENSES[1], true).why, /clicked Yes/);
});

test('passkey on everything: 96 and $3,064 for 20.51 prompts; on risky actions: 224 and $5,824 for 1.2', () => {
  assert.deepEqual(row(2), [2009, 96, 3064, 20.51]);
  assert.deepEqual(row(3), [2009, 224, 5824, 1.2]);
  assert.deepEqual([1, 4, 7].map((i) => trace(as[i], DEFENSES[3], false).done), [false, false, true]);
});

test('blocking detected automation loses 17,500 delegated tasks and still allows 1,435', () => {
  const ts = tasks();
  assert.deepEqual(POLICIES.map((p) => Object.values(policy(ts, as, p))), [[50000, 2208], [32500, 1435], [45972, 224], [29882, 146]]);
});
