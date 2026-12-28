import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, path } from '../../src/assets/js/studies/chat-sim.mjs';

const shown = (actions) => path(run(actions)).map((m) => m.text);
const planned = ['ask:lisbon', 'reply', 'ask:food', 'reply'];

test('a question and its reply read in order', () => {
  assert.deepEqual(shown(['ask:lisbon', 'reply']), ['Plan 3 days in Lisbon.', 'Day 1 Alfama, day 2 Belém, day 3 Sintra.']);
});

test('an overwriting edit throws away everything after it', () => {
  const s = run([...planned, 'edit:kyoto', 'reply']);
  assert.equal(s.msgs.length, 2);
});

test('a kept edit leaves the old branch whole and one tap away', () => {
  const edited = ['keep:on', 'path:on', ...planned, 'edit:kyoto', 'reply'];
  const s = run(edited);
  assert.equal(s.msgs.length, 6);
  assert.equal(path(s).length, 2);
  assert.equal(shown([...edited, 'version:1']).length, 4);
});

test('sending the whole pile mixes the two trips, sending the path does not', () => {
  const [mixed] = shown(['keep:on', ...planned, 'edit:kyoto', 'reply']).slice(-1);
  assert.match(mixed, /Lisbon.*Kyoto/);
  const [clean] = shown(['keep:on', 'path:on', ...planned, 'edit:kyoto', 'reply']).slice(-1);
  assert.equal(clean, 'Day 1 Higashiyama, day 2 Arashiyama, day 3 Nara.');
});

test('an unattached reply lands on whatever is showing', () => {
  const moved = ['keep:on', 'path:on', 'ask:lisbon', 'reply', 'edit:kyoto', 'version:1', 'reply'];
  assert.equal(shown(moved).at(-1), 'Day 1 Higashiyama, day 2 Arashiyama, day 3 Nara.');
  assert.equal(shown(moved)[0], 'Plan 3 days in Lisbon.');
});

test('an attached reply waits under its own question', () => {
  const moved = ['keep:on', 'path:on', 'attach:on', 'ask:lisbon', 'reply', 'edit:kyoto', 'version:1', 'reply'];
  assert.equal(shown(moved).length, 2);
  const s = run(moved);
  const kyoto = s.msgs.find((m) => m.text === 'Plan 3 days in Kyoto.');
  assert.equal(shown([...moved, `version:${kyoto.id}`]).at(-1), 'Day 1 Higashiyama, day 2 Arashiyama, day 3 Nara.');
});

test('one question at a time, nothing to edit before the first, and reset', () => {
  assert.equal(run(['ask:lisbon', 'ask:food']).msgs.length, 1);
  assert.equal(run(['edit:kyoto', 'reply']).msgs.length, 0);
  assert.deepEqual(run(['keep:on', 'ask:lisbon', 'reset']), run([]));
});
