import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/removed-from-the-doc-sent-what-came-next.js');
const row = (id) => { const s = m.run(id); return [s.avg.toFixed(1), s.p95.toFixed(1), s.lost.toFixed(1), s.leaked, s.dayMs.toFixed(1)]; };

test('the book table for 400 revocations, all five policies', () => {
  assert.deepEqual(row('cache5'), ['73.2', '276.3', '2.6', 37, '5.0']);
  assert.deepEqual(row('cache30'), ['9.3', '29.0', '2.5', 37, '5.0']);
  assert.deepEqual(row('pushReplica'), ['0.3', '0.3', '0.3', 37, '5.0']);
  assert.deepEqual(row('pushToken'), ['0.3', '0.3', '0.3', 0, '5.1']);
  assert.deepEqual(row('pushLeader'), ['0.3', '0.3', '0.3', 0, '45.0']);
});

test('demo-only counts: 214 editors, readers 154.4 s, 366 fresh reads at the token', () => {
  const s = m.run('cache5');
  assert.deepEqual([s.editors, s.readers, s.readersAvg.toFixed(1), m.run('pushToken').freshReads], [214, 186, '154.4', 366]);
});

test("Kalle's case is revocation 7: leaked on a replica, refused at the token", () => {
  assert.equal(m.leaks().length, 37);
  const r = m.run('cache5').rs[m.STORY];
  const o = m.run('cache5').out[m.STORY];
  assert.deepEqual([m.sec(r.write), m.sec(o.fetchAt), m.sec(o.replicaLag), m.sec(o.staleMs), r.editing], ['8.0 s', '8.1 s', '12.5 s', '268.1 s', false]);
  assert.equal(m.timeline(m.STORY, 'cache5').leaked, true);
  assert.equal(m.timeline(m.STORY, 'pushToken').events.at(-1).tone, 'ok');
});

test('headlines and squares match the counts', () => {
  assert.match(m.headline(m.run('cache5')).text, /73\.2 s on average \(276\.3 s at the 95th percentile\).*37 of 400/);
  assert.match(m.headline(m.run('pushToken')).text, /0\.3 s.*0 of 400.*5\.1 ms/);
  assert.equal((m.render('cache5').match(/dk-bg-critical"><\/span>/g) || []).length, 37);
  assert.doesNotMatch(m.render('pushToken'), /style="/);
});
