#!/usr/bin/env node
// Bundles the challenge runner's third-party code into src/assets/vendor. Run by hand after an upgrade.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const OUT = 'src/assets/vendor';
const bundles = {
  'acorn.js': `export { parse } from 'acorn';`,
  // Only loaded for a TypeScript exercise, on its first run.
  'sucrase.js': `export { transform } from 'sucrase';`,
  'codemirror.js': `
    export { EditorState, StateEffect, StateField } from '@codemirror/state';
    export { EditorView, Decoration, WidgetType, keymap, lineNumbers, drawSelection, highlightActiveLine } from '@codemirror/view';
    export { history, historyKeymap, defaultKeymap } from '@codemirror/commands';
    export { indentOnInput, bracketMatching, syntaxHighlighting, HighlightStyle } from '@codemirror/language';
    export { javascriptLanguage, typescriptLanguage } from '@codemirror/lang-javascript';
    export { cssLanguage } from '@codemirror/lang-css';
    export { tags } from '@lezer/highlight';`,
  'accessible-name.js': `import { computeAccessibleName, getRole, isInaccessible } from 'dom-accessibility-api'; window.__names = { computeAccessibleName, getRole, isInaccessible };`,
};

const used = new Set();
for (const [file, contents] of Object.entries(bundles)) {
  const { metafile } = await build({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true, minify: true, charset: 'utf8', legalComments: 'none', metafile: true, target: 'es2022',
    format: file === 'accessible-name.js' ? 'iife' : 'esm', outfile: path.join(OUT, file),
  });
  for (const input of Object.keys(metafile.inputs)) {
    const name = input.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];
    if (name) used.add(name);
  }
  console.log(file, `${(gzipSync(fs.readFileSync(path.join(OUT, file))).length / 1024).toFixed(1)} KB gzip`);
}

const notices = [...used].sort().map((name) => {
  const dir = path.join('node_modules', name);
  const { version, license } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const file = fs.readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
  if (!file) throw new Error(`${name} has no licence file`);
  return `${name} ${version} (${license})\n\n${fs.readFileSync(path.join(dir, file), 'utf8').trim()}`;
});
fs.writeFileSync(path.join(OUT, 'LICENSES.txt'), `${notices.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`);
