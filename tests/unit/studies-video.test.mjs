import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LADDER, run, playing, buffered } from '../../src/assets/js/studies/video-sim.mjs';

const good = ['net:good', 'run:20'];
const label = (s) => LADDER[playing(s)].label;

test('it starts small and sharpens within seconds on a good network', () => {
  assert.equal(label(run(['net:good', 'run:1'])), '432p');
  assert.equal(label(run(good)), '720p');
  assert.equal(run(good).stalls, 0);
});

test('a drop does not show at once, because earlier pieces play first', () => {
  const s = run([...good, 'net:weak', 'run:6']);
  assert.equal(label(s), '720p');
});

test('then the picture goes soft and never freezes', () => {
  const s = run([...good, 'net:weak', 'run:42']);
  assert.ok(playing(s) <= 1, `still ${label(s)}`);
  assert.equal(s.stalls, 0);
});

test('insisting on the sharpest freezes the same ride', () => {
  const s = run([...good, 'mode:top', 'net:weak', 'run:48']);
  assert.equal(s.stalled, true);
  assert.ok(s.stalls >= 1);
});

test('the player never holds more than 30 seconds ahead', () => {
  assert.ok(buffered(run(['net:good', 'run:120'])) <= 30);
});

test('no signal freezes any player once the buffer is gone', () => {
  const s = run([...good, 'net:none', 'run:40']);
  assert.equal(s.stalled, true);
  assert.equal(buffered(s), 0);
});

test('reset starts again, and the same actions give the same state', () => {
  assert.deepEqual(run(['net:weak', 'run:9', 'reset', ...good]), run(good));
});
