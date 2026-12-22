import test from 'node:test';
import assert from 'node:assert/strict';
import nunjucks from 'nunjucks';
import { checkChapter } from '../../scripts/content/add-checks.mjs';
import { parseChecks } from '../../lib/case-checks.mjs';

test('check text with Nunjucks delimiters renders literally', () => {
  const html = nunjucks.renderString(checkChapter([{ level: 'mid', q: 'Why does <code>value={{ theme }}</code> re-render?', options: ['{% if %} a', 'b {# c #}', 'd'], correct: 1, why: 'Because {{ }} is a new object.' }]), {});
  const [check] = parseChecks(html);
  assert.equal(check.question, 'Why does `value={{ theme }}` re-render?');
  assert.deepEqual(check.options, ['{% if %} a', 'b {# c #}', 'd']);
  assert.equal(check.why, 'Because {{ }} is a new object.');
});
