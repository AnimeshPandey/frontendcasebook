import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/card-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/card-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/card-${name}.js`, 'utf8');
const all = ['caret', 'room', 'groups', 'fill', 'direct'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = (format) => checks.map((c) => c.passes(format));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['caret', ['type', 'fix', 'pay'], 'moved'],
    ['room', ['paste', 'pay'], 'cut'],
    ['groups', ['work', 'pay'], 'short'],
    ['fill', ['saved'], 'typing'],
    ['direct', ['type', 'fix', 'pay'], 'logged'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('a number once logged stays logged, and a mistyped one is never sent', () => {
  const after = run(['room:on', 'fill:on', 'saved', 'pay', 'type']);
  assert.equal(after.server, 'number');
  assert.equal(run(['room:on', 'fill:on', 'saved', 'pay', 'direct:on', 'saved', 'pay']).server, 'number');
  const mistyped = run(['room:on', 'type', 'pay']);
  assert.deepEqual([mistyped.note, mistyped.route, mistyped.server], ['Check the card number', null, null]);
});

test('the 16 character limit cuts typing as well as a paste', () => {
  assert.equal(summary(run(['type'])).field, '4242 4242 9242 4');
  assert.deepEqual(summary(run(['groups:on', 'work'])), { field: '3782 822463 1000', paid: false, server: null, wrong: ['cut'] });
  assert.deepEqual(summary(run(['work', 'pay'])).wrong, ['cut']);
  assert.deepEqual(summary(run(['type', 'fix'])).wrong, ['cut', 'moved']);
});

test('a wrong or cut number is declined, and a whole one is paid once', () => {
  assert.equal(without(null, ['type', 'pay']).paid, false);
  assert.equal(summary(run(['paste', 'pay'])).paid, false);
  const paid = without(null, ['type', 'fix', 'pay', 'pay', 'fix']);
  assert.deepEqual([paid.paid, paid.server, paid.field], [true, 'token', '4242 4242 4242 4242']);
});

test('the shop holds nothing until the form is paid', () => {
  for (const actions of [['type', 'fix'], ['paste'], ['work', 'pay'], ['saved']]) assert.equal(summary(run(actions)).server, null);
});

test('start again keeps the boxes and clears the field', () => {
  const state = run(['caret:on', 'type', 'fix', 'restart']);
  assert.equal(state.caret, true);
  assert.deepEqual(summary(state), { field: '', paid: false, server: null, wrong: [] });
});

test('the predict cards show what the model does', () => {
  const { card } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(card.length, 6);
  for (const c of card) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails five checks and the solution passes all six', () => {
  assert.deepEqual(passing(load(code('broken'))), [true, false, false, false, false, false]);
  assert.deepEqual(passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', () => {
  for (const [name, format] of Object.entries({
    'cursor at the end': edit('caret: at };', 'caret: text.length };'),
    'cursor at the same character': edit('caret: at };', 'caret };'),
    'no cursor returned': edit('caret: at };', '};'),
    'spaces not handled': edit("value.length < previous.length && digits === previous.replace(/\\D/g, '')", 'false'),
    'only backspace handled': edit("if (onlySpace && inputType === 'deleteContentForward')", 'if (false)'),
    'every deletion takes two': edit(" && digits === previous.replace(/\\D/g, '')", ''),
    'no 15 digit cards': edit("const amex = /^3[47]/.test(digits);", 'const amex = false;'),
    'only 37 counts': edit('/^3[47]/', '/^37/'),
    'length not capped for 15 digit cards': edit('amex ? 15 : 19', '19'),
    'letters kept': edit("let digits = value.replace(/\\D/g, '');", "let digits = value.replace(/ /g, '');"),
    'any 3 is a 15 digit card': edit('/^3[47]/', '/^3/'),
    'every card capped at 16': edit('amex ? 15 : 19', 'amex ? 15 : 16'),
    'no cap for other cards': edit('digits.slice(0, amex ? 15 : 19)', 'amex ? digits.slice(0, 15) : digits'),
    'a paste puts the cursor at the end': edit('caret: at };', "caret: inputType === 'insertFromPaste' ? text.length : at };"),
    'grouped as 15 only once complete': edit('/^3[47]/.test(digits)', '/^3[47]/.test(digits) && digits.length >= 15'),
  })) assert.ok(passing(format).includes(false), name);
});

test('other right shapes pass', () => {
  for (const [name, format] of Object.entries({
    'cursor after the space': edit('return { value: text, caret: at };', "return { value: text, caret: text[at] === ' ' ? at + 1 : at };"),
    'cursor found by walking the text': edit('return { value: text, caret: at };', "let end = 0;\n  for (let seen = 0; end < text.length && seen < before; end++) if (text[end] !== ' ') seen++;\n  return { value: text, caret: end };"),
    'space added after each group': edit('return { value: text, caret: at };', "return { value: [4, 8, 12].includes(digits.length) && !amex ? `${text} ` : text, caret: at };"),
  })) assert.deepEqual(passing(format), [true, true, true, true, true, true], name);
});
