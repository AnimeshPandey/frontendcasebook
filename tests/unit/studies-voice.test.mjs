import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, summary } from '../../src/assets/js/studies/voice-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/voice-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/voice-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};
const at = (actions) => summary(run(actions));

test('nothing stops it until the app stops the sound', () => {
  assert.deepEqual(at(['ask', 'talk']), { phase: 'finished', heard: 5, server: 5 });
  assert.deepEqual(at(['stop:on', 'ask', 'talk']), { phase: 'stopped', heard: 2, server: 5 });
  assert.deepEqual(at(['stop:on', 'truncate:on', 'ask', 'talk']), { phase: 'stopped', heard: 2, server: 2 });
});

test('asking again repeats what the server believes was said', () => {
  assert.equal(run(['stop:on', 'ask', 'talk', 'again']).repeated, 5);
  assert.equal(run(['stop:on', 'truncate:on', 'ask', 'talk', 'again']).repeated, 2);
});

test('a cough and a loudspeaker each need their own fix', () => {
  assert.equal(at(['stop:on', 'truncate:on', 'ask', 'cough']).phase, 'stopped');
  assert.equal(at(['stop:on', 'patient:on', 'ask', 'cough']).phase, 'finished');
  assert.equal(at(['stop:on', 'patient:on', 'speaker', 'ask']).heard, 1);
  assert.equal(at(['stop:on', 'patient:on', 'echo:on', 'speaker', 'ask']).phase, 'speaking');
});

test('nothing changes under an answer that is being read', () => {
  const s = run(['ask', 'stop:on', 'speaker', 'ask']);
  assert.deepEqual([s.stop, s.speaker, s.phase], [false, false, 'speaking']);
});

test('the starting code fails and the fix passes', async () => {
  assert.ok((await failing(read('broken'))).length >= 4);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return fixed.replace(from, to);
  };
  const cancel = "if (generating) env.send({ type: 'response.cancel' });";
  const shortcuts = {
    'stops at the first sound': edit('}, 300);', '}, 0);'),
    'forgets that the sound ended': edit('speech += 1;\n    },', '},'),
    'never tells the server': edit("env.send({ type: 'conversation.item.truncate'", "({ type: 'conversation.item.truncate'"),
    'asks how much was heard after stopping': edit('const heard = Math.floor(env.played(current));\n    env.stop();', 'env.stop();\n    const heard = Math.floor(env.played(current));'),
    'plays late audio': edit('if (cut.has(item)) return;\n', ''),
    'remembers only the last one it cut': edit('cut.add(item);', 'cut.clear();\n    cut.add(item);'),
    'leaves a waiting answer in the conversation': edit('for (const item of waiting) truncate(item, 0);', ''),
    'cancels finished answers too': edit(cancel, "env.send({ type: 'response.cancel' });"),
    'never cancels': edit(cancel, ''),
    'truncates before cancelling': edit(cancel, '').replace('generating = null;\n  }', `${cancel}\n    generating = null;\n  }`),
    'sends a fraction of a millisecond': edit('Math.floor(env.played(current))', 'env.played(current) + 0.5'),
    'acts in silence': edit('if (!current) return;', ''),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.ok((await failing(code)).length, name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).voice;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(at(card.do), card.shows, card.ask);
});
