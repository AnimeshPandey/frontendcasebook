#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { statSync } from 'node:fs';
import path from 'node:path';
import casebook from '../index.js';

const USAGE = `Usage: casebook-lint [paths...] [--format text|github]

Checks JavaScript, JSX and CSS for the faults the Frontend Casebook documents,
with the project's own ESLint and Stylelint. Each finding links to its case.
Paths default to the current folder; node_modules is skipped.
On GitHub Actions the format is github: annotations on the pull request.`;

const { values, positionals } = parseArgs({ allowPositionals: true, options: { format: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}
const format = values.format ?? (process.env.GITHUB_ACTIONS === 'true' ? 'github' : 'text');
const paths = positionals.length ? positionals : ['.'];
const isDir = (p) => statSync(p, { throwIfNoEntry: false })?.isDirectory();

const load = (name) => import(name).then((m) => m.default ?? m, () => null);
const [eslint, stylelint] = await Promise.all([load('eslint'), load('stylelint')]);
if (!eslint && !stylelint) {
  console.error('casebook-lint runs your project\'s ESLint and Stylelint. Install one or both:\n  npm install --save-dev eslint stylelint');
  process.exit(2);
}

const findings = [];
let checked = 0;
if (eslint) {
  const linter = new eslint.ESLint({
    overrideConfigFile: true,
    overrideConfig: [{ files: ['**/*.jsx'], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } }, casebook.configs.recommended],
    errorOnUnmatchedPattern: false,
    warnIgnored: false,
  });
  const targets = paths.filter((p) => isDir(p) || /\.[cm]?jsx?$/.test(p));
  for (const r of targets.length ? await linter.lintFiles(targets) : []) {
    checked++;
    for (const m of r.messages) findings.push({ file: r.filePath, line: m.line, col: m.column, rule: m.ruleId ?? 'parse', text: m.message });
  }
}
if (stylelint) {
  const { recommended } = await import('../stylelint/index.js');
  const files = paths.flatMap((p) => (isDir(p) ? [`${p.replace(/\/$/, '')}/**/*.css`] : /\.css$/.test(p) ? [p] : []));
  const { results } = files.length ? await stylelint.lint({ files, config: recommended, allowEmptyInput: true }) : { results: [] };
  for (const r of results) {
    checked++;
    for (const w of r.warnings) findings.push({ file: r.source, line: w.line, col: w.column, rule: w.rule, text: w.text.replace(` (${w.rule})`, '') });
  }
}

const rel = (f) => path.relative(process.cwd(), f).split(path.sep).join('/');
// GitHub's workflow-command escaping: data escapes % CR LF, properties also : and ,
const data = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const prop = (s) => data(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
for (const f of findings) {
  console.log(format === 'github'
    ? `::warning file=${prop(rel(f.file))},line=${f.line},col=${f.col},title=${prop(f.rule)}::${data(f.text)}`
    : `${rel(f.file)}:${f.line}:${f.col} ${f.text} (${f.rule})`);
}
const files = new Set(findings.map((f) => f.file)).size;
const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
console.log(findings.length ? `${n(findings.length, 'fault')} in ${n(files, 'file')}.` : `No Casebook faults in ${n(checked, 'file')}.`);
process.exit(findings.length ? 1 : 0);
