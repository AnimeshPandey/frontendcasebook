import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, summary, lies } from '../../src/assets/js/studies/call-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/call-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/call-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};
const at = (actions) => summary(run(actions));
const lying = (actions) => lies(run(actions));

test('each thing that goes wrong makes a button lie until its fix is on', () => {
  for (const [fix, actions, button] of [['carry', ['mic', 'headset'], 'mic'], ['system', ['press'], 'mic'], ['lost', ['revoke'], 'mic'], ['watch', ['bar'], 'share']]) {
    assert.equal(lying(actions)[button], true, actions.join());
    assert.equal(lying([`${fix}:on`, ...actions])[button], false, fix);
  }
});

test('a tap after the switch brings the button and the track back together', () => {
  assert.equal(lying(['mic', 'headset', 'mic', 'mic']).mic, false);
});

test('no headset can be opened once the mic is taken away', () => {
  assert.equal(run(['revoke', 'headset']).headset, false);
});

test('sharing can be stopped and started from the app', () => {
  assert.equal(at(['share']).share, 'Share screen');
  assert.equal(at(['share', 'share']).share, 'Stop sharing');
  assert.equal(lying(['bar', 'share']).share, false);
});

test('the starting code fails and the fix passes', async () => {
  assert.equal((await failing(read('broken'))).length, checks.length);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return fixed.replace(from, to);
  };
  const shortcuts = {
    'can only mute': edit('muted = !muted;\n      mic.enabled = !muted;', 'muted = !muted;\n      mic.enabled = false;'),
    'puts blocked above muted': edit("muted ? 'muted' : mic.muted ? 'blocked' : 'on'", "mic.muted ? 'blocked' : muted ? 'muted' : 'on'"),
    'leaves a new mic on': edit('mic.enabled = !muted;\n    watch(mic);', 'watch(mic);'),
    'mutes every new mic': edit('mic.enabled = !muted;\n    watch(mic);', 'mic.enabled = false;\n    watch(mic);'),
    'keeps the old mic open': edit('mic.stop();\n      use(track);', 'use(track);'),
    'never hears the unmute': edit("['mute', 'unmute', 'ended']", "['mute', 'ended']"),
    'listens to the first mic only': edit('watch(mic);\n    paint();', 'paint();').replace('use(micTrack);', 'use(micTrack);\n      watch(micTrack);'),
    'calls an ended mic muted': edit("if (mic.readyState === 'ended') state = 'gone';", ''),
    'forgets to redraw after stop': edit('screen.stop();\n      paint();', 'screen.stop();'),
    'only forgets the screen': edit('screen.stop();\n      paint();', 'env.show({ mic: muted ? \'muted\' : \'on\', share: false });'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.ok((await failing(code)).length, name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).call;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(at(card.do), card.shows, card.ask);
});
