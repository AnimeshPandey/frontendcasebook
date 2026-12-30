import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/blocks-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/blocks-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/blocks-${name}.js`, 'utf8');
const all = ['follow', 'join', 'compose', 'perline', 'step', 'buttons'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['enter', 'back', 'compose', 'paste', 'undo', 'move'];
const passing = (create) => checks.map((c) => c.passes(create));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['follow', ['enter'], 'follow'],
    ['join', ['back'], 'join'],
    ['compose', ['compose'], 'compose'],
    ['perline', ['paste'], 'paste'],
    ['step', ['paste', 'undo'], 'undo'],
    ['buttons', ['move'], 'drag'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('with every fix, actions in any order leave the cursor in the text', () => {
  for (const order of [everything, [...everything].reverse(), ['paste', 'move', 'back', 'undo', 'enter', 'compose']]) {
    for (const fixes of [all, []]) {
      const s = run([...fixes.map((f) => `${f}:on`), ...order]);
      const [line, at] = s.caret;
      assert.ok(line >= 0 && line < s.lines.length && at >= 0 && at <= s.lines[line].length, `${fixes.length} ${order.join(' ')} ${s.caret}`);
      if (fixes.length) assert.deepEqual(s.wrong, [], order.join(' '));
    }
  }
  assert.equal(run(['enter', 'follow:on']).follow, false);
  assert.equal(can(run([])).undo, false);
  assert.equal(run(['follow:on', 'enter', 'restart']).follow, true);
});

test('nothing is flagged when nothing went wrong', () => {
  for (const [fix, actions] of [['follow', ['enter', 'undo']], ['join', ['back', 'undo']], ['buttons', ['move', 'undo']]]) {
    const before = run([]);
    const after = run([`${fix}:on`, ...actions]);
    assert.deepEqual([after.lines, after.wrong], [before.lines, []], actions.join(' '));
  }
  assert.deepEqual(run(['buttons:on', 'compose', 'move', 'back']).wrong, ['compose']);
});

test('one undo restores what was there before', () => {
  const before = run([]);
  const after = run(['step:on', 'perline:on', 'paste', 'undo']);
  assert.deepEqual(after.lines, before.lines);
  assert.deepEqual(after.caret, before.caret);
});

test('the predict cards show what the model does', () => {
  const { blocks } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(blocks.length, 6);
  for (const c of blocks) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails and the solution passes all six', () => {
  assert.deepEqual(passing(load(code('broken'))), [false, false, false, false, false, false]);
  assert.deepEqual(passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', () => {
  for (const [name, create] of Object.entries({
    'cursor stays on the old line': edit("    line += 1;\n    at = 0;\n  }", '  }'),
    'join puts the cursor at the end': edit("      at = lines[line - 1].length;\n      lines.splice(line - 1, 2, lines[line - 1] + lines[line]);", "      lines.splice(line - 1, 2, lines[line - 1] + lines[line]);\n      at = lines[line - 1].length;"),
    'no letter delete': edit('if (at > 0) {', 'if (at > 1e9) {'),
    'ignores isComposing': edit('if (isComposing || keyCode === 229) return;', 'if (keyCode === 229) return;'),
    'ignores 229': edit('if (isComposing || keyCode === 229) return;', 'if (isComposing) return;'),
    'keeps the carriage return': edit('/\\r\\n|\\r|\\n/', '/\\n/'),
    'cursor at the end of the last line': edit('at = parts.at(-1).length;\n      parts[parts.length - 1] += tail;', 'parts[parts.length - 1] += tail;\n      at = parts.at(-1).length;'),
    'drops the text after the cursor': edit('parts[parts.length - 1] += tail;', ''),
    'empty paste is a change': edit('if (!text) return;', ''),
    'undo saves no cursor': edit('if (last) ({ lines, line, at } = last);', 'if (last) ({ lines } = last);'),
    'nothing to undo at line start': edit('    } else if (line > 0) {\n      save();', '    } else if (line > 0) {'),
    'saves even when nothing changes': edit('  function backspace() {\n', '  function backspace() {\n    save();\n'),
    'cursor does not follow': edit('line = order.indexOf(line);', ''),
    'move out of range still moves': edit('if (!by || from < 0 || from >= lines.length || to < 0 || to >= lines.length) return;', 'if (!by) return;'),
    'swaps instead of moves': edit('order.splice(to, 0, ...order.splice(from, 1));', '[order[from], order[to]] = [order[to], order[from]];'),
    'join always into line one': edit('lines.splice(line - 1, 2, lines[line - 1] + lines[line]);', 'lines.splice(0, 2, lines[0] + lines[1]);'),
    'Enter at the start is ignored': edit("if (key === 'Enter') split();", "if (key === 'Enter' && at > 0) split();"),
    'no delete at position one': edit('if (at > 0) {', 'if (at > 1) {'),
    'a deleted letter cannot come back': edit('    if (at > 0) {\n      save();', '    if (at > 0) {'),
    'only two steps of history': edit('const save = () => past.push({ lines: [...lines], line, at });', 'const save = () => { past.push({ lines: [...lines], line, at }); if (past.length > 2) past.shift(); };'),
    'remembers a move of nothing': edit('if (!by || from < 0', 'if (!by) return save();\n      if (from < 0'),
    'lone carriage return kept': edit('/\\r\\n|\\r|\\n/', '/\\r?\\n/'),
    'backspace ignores composing': edit('if (isComposing || keyCode === 229) return;', "if (keyCode === 229 || (isComposing && key === 'Enter')) return;"),
    'cursor does not shift when a line passes it': edit('line = order.indexOf(line);', 'if (line === from) line = to;'),
  })) assert.ok(passing(create).includes(false), name);
});
