import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/stream-checks.mjs';
import { run, summary, view, status } from '../../src/assets/js/studies/stream-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/stream-${name}.js`, 'utf8');
const all = ['decode', 'fence', 'follow', 'stop', 'cut'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['decode', ['ask'], 'split'],
    ['fence', ['ask', 'part'], 'raw'],
    ['follow', ['ask', 'up', 'part'], 'yank'],
    ['stop', ['ask', 'stop', 'part'], 'runaway'],
    ['cut', ['ask', 'drop'], 'cut'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('the whole answer ends finished, and the boxes are chosen before asking', () => {
  const done = run(['ask', 'part', 'part']);
  assert.equal(status(done), 'Finished');
  assert.ok(view(done).some((b) => b.code && !b.open));
  assert.equal(run(['ask', 'cut:on']).cut, false);
  assert.equal(run(['cut:on', 'ask', 'drop', 'part']).got, 1);
  assert.deepEqual(summary(run(['stop:on', 'ask', 'restart'])), { got: 0, status: '', wrong: [] });
});

test('a lost character stays lost, and a dropped stream can follow an unheeded Stop', () => {
  assert.ok(view(run(['ask', 'part', 'part']))[0].text.includes('�'));
  assert.deepEqual(run(['ask', 'stop', 'drop']).wrong, ['split', 'cut']);
});

test('the predict cards show what the model does', () => {
  const { stream } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(stream.length, 6);
  for (const c of stream) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails and the solution passes all six', async () => {
  assert.deepEqual(await passing(load(code('broken'))), [false, false, false, false, false, false]);
  assert.deepEqual(await passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', async () => {
  for (const [name, create] of Object.entries({
    'decodes each chunk alone': edit('decoder.decode(bytes, { stream: true })', 'new TextDecoder().decode(bytes)'),
    'forgets to say more is coming': edit('decoder.decode(bytes, { stream: true })', 'decoder.decode(bytes)'),
    'never marks a block open': edit('open: i % 2 === 1 && i === all.length - 1', 'open: false'),
    'no code blocks': edit('code: i % 2 === 1,', 'code: false,'),
    'looks after drawing': edit('    const follow = view.atBottom();\n    view.render(blocks(), status);\n    if (follow) view.follow();', '    view.render(blocks(), status);\n    if (view.atBottom()) view.follow();'),
    'always follows': edit('if (follow) view.follow();', 'view.follow();'),
    'never cut': edit("end('cut');\n    },\n    stop", "end('complete');\n    },\n    stop"),
    'ignores running out of room': edit("reason === 'max_tokens' ? 'cut' : 'complete'", "'complete'"),
    'redraws after the end': edit('    if (over) return;\n    over = true;', '    over = true;'),
    'does not cancel': edit('      view.cancel();\n', ''),
    'keeps writing after stop': edit('      if (over) return;\n      text +=', '      text +='),
    'cancels a finished answer': edit('      if (over) return;\n      view.cancel();', '      view.cancel();'),
    'last code block always open': edit('open: i % 2 === 1 && i === all.length - 1', "open: i % 2 === 1 && !text.slice(text.lastIndexOf(part) + part.length).startsWith('```') || (i === all.length - 2 && !all.at(-1))"),
    'splits on backticks anywhere': edit('split(/^```.*$/m)', 'split(/```.*$/m)'),
    'follows at the end': edit('if (follow) view.follow();', "if (follow || status !== 'writing') view.follow();"),
    'empty when complete': edit('view.render(blocks(), status);', "view.render(status === 'complete' ? [] : blocks(), status);"),
  })) assert.ok((await passing(create)).includes(false), name);
});
