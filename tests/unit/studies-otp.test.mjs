import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/otp-checks.mjs';
import { run, summary, FIRST } from '../../src/assets/js/studies/otp-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/otp-${name}.js`, 'utf8');
const all = ['one', 'auto', 'clean', 'once', 'newest'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['one', ['paste'], 'boxes'],
    ['auto', ['tap'], 'nofill'],
    ['clean', ['paste'], 'cut'],
    ['once', ['paste'], 'twice'],
    ['newest', ['resend', 'old'], 'old'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('after signing in, nothing more is sent', () => {
  const state = run(['one:on', 'clean:on', 'once:on', 'paste', 'paste', 'resend']);
  assert.deepEqual([state.signed, state.sends, state.codes], [true, 1, [FIRST]]);
});

test('start again keeps the boxes and forgets the rest', () => {
  const state = run(['one:on', 'once:on', 'resend', 'old', 'restart']);
  assert.equal(state.one, true);
  assert.deepEqual([state.codes, state.field, state.wrong], [[FIRST], '', []]);
});

test('the predict cards show what the model does', () => {
  const { otp } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(otp.length, 6);
  for (const c of otp) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code passes one check and the solution passes all six', async () => {
  assert.deepEqual(await passing(load(code('broken'))), [true, false, false, false, false, false]);
  assert.deepEqual(await passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', async () => {
  for (const [name, create] of Object.entries({
    'cuts before cleaning': edit("(found ? found[0] : value).replace(/\\D/g, '').slice(0, 6)", "value.slice(0, 6).replace(/\\D/g, '')"),
    'takes the first six digits of anything': edit('(found ? found[0] : value)', 'value'),
    'joins separate numbers': edit('(found ? found[0] : value)', '(value.replace(/[ -]/g, "").match(/\\d{6}/)?.[0] ?? value)'),
    'number, not text': edit('submit(code)', 'submit(Number(code))'),
    'sends short codes': edit('code.length < 6 || ', ''),
    'sends repeats': edit('      sent.add(code);\n', ''),
    'clears after a refusal': edit('.catch(() => {})', ".catch(() => show(''))"),
    'never sends a second code': edit('sent.has(code)', 'sent.size > 0'),
    'never fills the field': load(code('fixed').replace('      show(code);\n', '')),
  })) assert.ok((await passing(create)).includes(false), name);
});

test('the other common shape passes', async () => {
  const create = load(`function createCode(submit, show) {
    const sent = [];
    return { input(value) {
      const match = value.match(/\\b\\d{3}[\\s-]?\\d{3}\\b/);
      const code = match ? match[0].replace(/[\\s-]/g, '') : value.replace(/\\D/g, '').slice(0, 6);
      show(code);
      if (code.length !== 6 || sent.includes(code)) return;
      sent.push(code);
      Promise.resolve(submit(code)).catch(() => {});
    } };
  }`);
  assert.deepEqual(await passing(create), [true, true, true, true, true, true]);
});
