import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, apply, clock, age, stale, project } from '../../src/assets/js/studies/car-sim.mjs';
import { checks, load } from '../../src/assets/js/studies/car-checks.mjs';

const ride = (...actions) => run(actions);
const along = (s) => Math.round(project(s.car).d);
const SMOOTH = ['slide:on', 'road:on'];

test('drawing each reading where it lands makes the car wait, then jump', () => {
  assert.equal(along(ride('wait:7')), 0);
  assert.equal(along(ride('wait:16')), 160);
});

test('sliding in a straight line leaves the road, sliding along it does not', () => {
  assert.ok(ride('slide:on', 'wait:59').offRoad > 0);
  assert.equal(ride(...SMOOTH, 'wait:59').offRoad, 0);
});

test('a late reading reverses the car unless older readings are dropped', () => {
  assert.ok(ride(...SMOOTH, 'fault:late', 'wait:33').backwards > 0);
  assert.equal(ride(...SMOOTH, 'order:on', 'fault:late', 'wait:33').backwards, 0);
});

test('a wild reading moves the car unless vague readings are skipped', () => {
  assert.ok(ride(...SMOOTH, 'fault:wild', 'wait:21').backwards > 0);
  assert.equal(ride(...SMOOTH, 'vague:on', 'fault:wild', 'wait:21').backwards, 0);
});

test('in a tunnel only the honest app says how old the position is', () => {
  const s = ride(...SMOOTH, 'fault:tunnel', 'wait:27');
  assert.equal(age(s), 20);
  assert.equal(stale(s), false);
  assert.equal(stale(ride(...SMOOTH, 'honest:on', 'fault:tunnel', 'wait:27')), true);
});

test('with every box ticked no fault reverses the car or takes it off the road', () => {
  for (const fault of ['none', 'late', 'wild', 'tunnel']) {
    for (let n = 1; n < 59; n += 1) {
      const s = ride(...SMOOTH, 'order:on', 'vague:on', 'honest:on', `fault:${fault}`, `wait:${n}`);
      assert.equal(s.offRoad + s.backwards, 0, `${fault} at ${n}`);
      if (fault === 'none') assert.equal(stale(s), false, `${fault} at ${n}`);
    }
  }
});

const code = (name) => fs.readFileSync(new URL(`../../src/_includes/study-code/car-${name}.js`, import.meta.url), 'utf8');
const failing = async (src) => {
  const bad = [];
  for (const c of checks) if (!(await c.passes(load(src)))) bad.push(c.name);
  return bad;
};
const edit = (from, to) => {
  const src = code('fixed');
  assert.ok(src.includes(from), from);
  return src.replace(from, () => to);
};

test('the fixed tracker passes every check, at either end of the allowed delay', async () => {
  assert.deepEqual(await failing(code('fixed')), []);
  for (const behind of [6, 12]) assert.deepEqual(await failing(edit('const BEHIND = 9;', `const BEHIND = ${behind};`)), [], `${behind}`);
});

test('the broken tracker passes only the first and the fifth', async () => {
  assert.deepEqual(await failing(code('broken')), [1, 2, 3, 5].map((i) => checks[i].name));
});

test('shortcuts do not pass', async () => {
  const shortcuts = {
    'keeps arrival order': edit(' || reading.taken <= readings.at(-1)?.taken', ''),
    'slots late readings back in': edit(' || reading.taken <= readings.at(-1)?.taken) return;\n      readings.push(reading);', ') return;\n      readings.push(reading);\n      readings.sort((a, b) => a.taken - b.taken);'),
    'trusts vague readings': edit('reading.accuracy > 50 || ', ''),
    'draws the newest at once': edit('const BEHIND = 9;', 'const BEHIND = 0;'),
    'jumps between readings': edit('const part = next.taken > prev.taken ? (when - prev.taken) / (next.taken - prev.taken) : 0;', 'const part = 0;'),
    'guesses past the last reading': edit('const part = next.taken > prev.taken ? (when - prev.taken) / (next.taken - prev.taken) : 0;\n      return { at: prev.at + (next.at - prev.at) * part,', 'const part = next.taken > prev.taken ? (when - prev.taken) / (next.taken - prev.taken) : 0;\n      const ahead = i < 0 ? (when - next.taken) * 10 : 0;\n      return { at: prev.at + (next.at - prev.at) * part + ahead,'),
    'says every reading is fresh': edit('age: now - readings.at(-1).taken', 'age: 0'),
    'refuses any lower position instead of reading accuracy': edit('reading.accuracy > 50 || ', 'readings.some((r) => reading.at < r.at) || '),
    'ignores anything over 8 metres': edit('reading.accuracy > 50', 'reading.accuracy > 8'),
    'ignores only over 149 metres': edit('reading.accuracy > 50', 'reading.accuracy > 149'),
    'assumes one speed': edit('return { at: prev.at + (next.at - prev.at) * part,', 'return { at: Math.min(Math.max(when * 10, readings[0].at), readings.at(-1).at),'),
  };
  for (const [name, src] of Object.entries(shortcuts)) assert.ok((await failing(src)).length, name);
});

test('a tracker that keeps only the last two readings passes too', async () => {
  assert.deepEqual(await failing(edit('readings.push(reading);', 'readings.push(reading);\n      readings.splice(0, readings.length - 2);')), []);
});

test('the clock goes past a minute', () => {
  assert.equal(clock(9), '0:09');
  assert.equal(clock(60), '1:00');
});

test('riding again keeps the signal and the boxes the reader chose', () => {
  const s = apply(ride(...SMOOTH, 'honest:on', 'fault:tunnel', 'wait:59'), 'again');
  assert.equal(s.t, 1);
  assert.deepEqual([s.fault, s.slide, s.road, s.order, s.vague, s.honest], ['tunnel', true, true, false, false, true]);
});

test('the screen is marked as reversing only while the car goes backwards', () => {
  const at = (n) => ride(...SMOOTH, 'fault:late', `wait:${n}`);
  assert.deepEqual([30, 31, 32].map((n) => at(n).reversing), [false, true, false]);
  assert.deepEqual([along(at(30)), along(at(31))], [182, 170]);
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).car;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ offRoad: s.offRoad > 0, backwards: s.backwards > 0, saysOld: stale(s) }, card.shows, card.ask);
  }
});
