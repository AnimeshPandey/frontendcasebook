import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/every-notification-read-aloud.js');
const pick = (r, keys) => Object.fromEntries(keys.map((k) => [k, r[k]]));
const K = ['announcements', 'speechS', 'cut', 'urgent', 'urgentHeard', 'urgentWorstS', 'routineHeard'];

test("the book's 30 minutes: 109 notifications in 31 bursts, the biggest 15 in 3.6 s at 13:09", () => {
  assert.equal(m.EVENTS.length, 109);
  assert.equal(m.bursts().length, 31);
  const b = m.biggestBurst();
  assert.deepEqual([b.length, m.EVENTS[b[0]], m.EVENTS[b[b.length - 1]] - m.EVENTS[b[0]]], [15, 789037, 3635]);
});

test("with no urgent ones the model gives the book's rows: every event 196.2 s and 3901 ms, a count 31 and 37.2 s", () => {
  assert.deepEqual(pick(m.replay('status', 0), ['announcements', 'speechS', 'meanWaitMs']), { announcements: 109, speechS: 196.2, meanWaitMs: 3901 });
  assert.deepEqual(pick(m.replay('fixed', 0), ['announcements', 'speechS', 'meanWaitMs', 'cut']), { announcements: 31, speechS: 37.2, meanWaitMs: 1665, cut: 0 });
});

test('1 in 20 urgent: alert cuts off 82 and 4 of 5 urgent, status makes one wait 21.6 s, fixed hears all 5 at once', () => {
  assert.deepEqual(pick(m.replay('alert', 20), K), { announcements: 109, speechS: 75.1, cut: 82, urgent: 5, urgentHeard: 1, urgentWorstS: 0, routineHeard: 26 });
  assert.deepEqual(pick(m.replay('status', 20), K), { announcements: 109, speechS: 196.2, cut: 0, urgent: 5, urgentHeard: 5, urgentWorstS: 21.6, routineHeard: 104 });
  assert.deepEqual(pick(m.replay('fixed', 20), K), { announcements: 36, speechS: 46.2, cut: 0, urgent: 5, urgentHeard: 5, urgentWorstS: 0, routineHeard: 104 });
});

test('the 10:37 warning: cut off at once by a mention, 7.7 s late when polite', () => {
  const at = (mode) => m.urgentOutcomes(m.replay(mode, 20), 20)[1];
  assert.deepEqual(pick(at('alert'), ['text', 'cut', 'cutBy']), { text: 'Urgent: ticket 4439 is due in 10 minutes', cut: true, cutBy: 'Elif mentioned you on ticket 4440' });
  assert.ok(at('alert').spokeS < 0.1);
  assert.equal(at('status').waitS, 7.711);
});

test('1 in 10 urgent: fixed still hears all 10, but urgent ones cut off 2 counts, so 94 of 99 are counted aloud', () => {
  assert.deepEqual(pick(m.replay('fixed', 10), K), { announcements: 42, speechS: 55.5, cut: 2, urgent: 10, urgentHeard: 10, urgentWorstS: 0, routineHeard: 94 });
  assert.equal(m.replay('alert', 10).urgentHeard, 2);
});
