import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/remote-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/remote-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/remote-${name}.js`, 'utf8');
const all = ['state', 'single', 'clock', 'order', 'confirm'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['both', 'move', 'quiet', 'old', 'lost'];
const passing = (create) => checks.map((c) => c.passes(create));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['state', 'both', 'replay'],
    ['single', 'move', 'echo'],
    ['clock', 'quiet', 'frozen'],
    ['order', 'old', 'stale'],
    ['confirm', 'lost', 'lie'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, [], order.join(' '));
  assert.equal(run(['both', 'state:on']).state, false);
  assert.equal(run(['state:on', 'both', 'restart']).state, true);
  assert.equal(can(run(['both'])).both, false);
});

test('the predict cards show what the model does', () => {
  const { remote } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(remote.length, 6);
  for (const c of remote) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails and the solution passes all six', () => {
  assert.deepEqual(passing(load(code('broken'))), [false, false, false, false, false, false]);
  assert.deepEqual(passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const variant = (...swaps) =>
  load(swaps.reduce((out, [from, to]) => {
    assert.ok(out.includes(from), from);
    return out.replace(from, to);
  }, code('fixed')));

test('a timer works as well as looking at the clock', () => {
  const create = variant(
    ['let pressed;', 'let silent = false;\n  let cancel = () => {};'],
    ['if (wanted === state.playing) wanted = undefined;', 'if (wanted === state.playing) ((wanted = undefined), cancel());'],
    ['pressed = env.now();', 'silent = false;\n      cancel();\n      cancel = env.later(() => (silent = true), 5000);'],
    ['env.now() - pressed >= 5000', 'silent'],
  );
  assert.deepEqual(passing(create), [true, true, true, true, true, true]);
});

test('a chain of short timers works too', () => {
  const create = variant(
    ['let pressed;', 'let silent = false;\n  let cancel = () => {};'],
    ['if (wanted === state.playing) wanted = undefined;', 'if (wanted === state.playing) ((wanted = undefined), cancel());'],
    ['pressed = env.now();', 'silent = false;\n      cancel();\n      let ticks = 0;\n      const tick = () => (++ticks === 5 ? (silent = true) : (cancel = env.later(tick, 1000)));\n      cancel = env.later(tick, 1000);'],
    ['env.now() - pressed >= 5000', 'silent'],
  );
  assert.deepEqual(passing(create), [true, true, true, true, true, true]);
});

test('near misses are rejected', () => {
  for (const [name, create] of Object.entries({
    'takes an equal number again': variant(['next.v <= state.v', 'next.v < state.v']),
    'no order': variant(['if (state && next.v <= state.v) return;', '']),
    'counts from receipt': variant(['state = next;', 'state = { ...next, at: env.now() };']),
    'moves while paused': variant(['const since = state.playing ? (env.now() - state.at) / 1000 : 0;', 'const since = (env.now() - state.at) / 1000;']),
    'rounds the position up': variant(['Math.floor(', 'Math.round(']),
    'second press flips': variant(['wanted ??= !state.playing;', 'wanted = wanted === undefined ? !state.playing : !wanted;']),
    'acts before any state': variant(['if (!state) return;\n      wanted', "if (!state) return env.send({ type: 'play' });\n      wanted"]),
    'claims the result at once': variant(["wanted ? 'starting' : 'pausing'", "wanted ? 'playing' : 'paused'"]),
    'gives up too soon': variant(['>= 5000', '>= 2000']),
    'never gives up': variant(['>= 5000', '>= Infinity']),
    'counts from the first press': variant(['pressed = env.now();', 'pressed ??= env.now();']),
    'any newer state ends the wait': variant(['if (wanted === state.playing) wanted = undefined;', 'wanted = undefined;']),
    'the wait never clears': variant(
      ['if (wanted === state.playing) wanted = undefined;', ''],
      ['if (wanted !== undefined)', 'if (wanted !== undefined && wanted !== state.playing)'],
    ),
    'an old wish reopens': variant(
      ['if (wanted === state.playing) wanted = undefined;', ''],
      ['wanted ??= !state.playing;', 'wanted = !state.playing;'],
      ['if (wanted !== undefined)', 'if (wanted !== undefined && wanted !== state.playing)'],
    ),
    'five seconds from the first of several presses': variant(
      ['pressed = env.now();', 'if (pressed === undefined || env.now() - pressed >= 5000) pressed = env.now();'],
      ['if (wanted === state.playing) wanted = undefined;', 'if (wanted === state.playing) ((wanted = undefined), (pressed = undefined));'],
    ),
    'old timers left running': variant(
      ['let pressed;', 'let silent = false;'],
      ['pressed = env.now();', 'silent = false;\n      env.later(() => (silent = true), 5000);'],
      ['env.now() - pressed >= 5000', 'silent'],
    ),
    'moves while starting': variant(['const since = state.playing ?', 'const since = state.playing || wanted ?']),
  })) assert.ok(passing(create).includes(false), name);
});
