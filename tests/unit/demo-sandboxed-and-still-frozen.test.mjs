import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/sandboxed-and-still-frozen.js');
const as = m.model();
const row = (id) => {
  const r = m.run(as, m.RUN.find((x) => x.id === id));
  return [Math.round(r.frozen), r.reloads, r.stopped, r.runaway];
};

test("the book's model: 10,000 apps, 353 loop forever, 300 of them on an isolating browser", () => {
  assert.equal(as.length, 10_000);
  assert.equal(as.filter((a) => a.runaway).length, 353);
  assert.equal(m.isolated(as), 300);
  assert.equal(as.filter((a) => a.malicious).length, 229);
});

test("main thread and a same-site sandboxed frame: 7,249 s frozen, 353 reloads, 0 of 353 stopped", () => {
  assert.deepEqual(row('main'), [7249, 353, 0, 353]);
  assert.deepEqual(row('same-site'), [7249, 353, 0, 353]);
});

test('a frame on a separate site with a heartbeat: 1,119 s, 53 reloads, 300 of 353 stopped', () => {
  assert.deepEqual(row('heartbeat'), [1119, 53, 300, 353]);
});

test('a worker in that frame, terminated after 2 s: 0 s, 0 reloads, 353 of 353 stopped', () => {
  assert.deepEqual(row('worker'), [0, 0, 353, 353]);
  assert.equal(m.WATCHDOG, 2);
});

test('the status text quotes the same counts', () => {
  const v = (id) => m.verdict(m.run(as, m.RUN.find((x) => x.id === id)), id);
  assert.match(v('main').text, /7,249 s frozen in total, 353 reloads, 0 of 353/);
  assert.match(v('heartbeat').text, /1,119 s frozen in total, 53 reloads, 300 of 353/);
  assert.deepEqual([v('same-site').tone, v('heartbeat').tone, v('worker').tone], ['bad', 'warn', 'ok']);
});
