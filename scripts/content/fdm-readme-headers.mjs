// Writes a Casebook link block under each chapter summary in a frontend-design-mastery checkout.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../..');
const { chaptersForCase } = require(path.join(ROOT, 'lib/fdm-links.js'));
const site = require(path.join(ROOT, 'src/_data/site.json'));
const chapters = require(path.join(ROOT, 'src/_data/fdm/chapters.json'));
const concepts = require(path.join(ROOT, 'src/_data/fdm/concepts.json'));
const live = require(path.join(ROOT, 'src/_data/manifest.json')).cases.filter((c) => c.status === 'live');
const START = '<!-- casebook:start -->';
const END = '<!-- casebook:end -->';

export function block(ch, cases) {
  const md = (s) => s.replace(/([[\]])/g, '\\$1');
  const list = cases.map((c) => `[${md(c.title)}](${site.url}${c.slug}/)`).join(', ');
  return `${START}\n**On the Casebook:** [this chapter with its demo drawn as charts](${site.url}book/${ch.slug}/).${list ? ` Bug cases on this topic: ${list}.` : ''}\n${END}`;
}

export function withBlock(readme, text) {
  const clean = readme.replace(new RegExp(`\\n*${START}[\\s\\S]*?${END}\\n*`), '\n\n');
  const m = clean.match(/^> (?!Level:).+$/m) || clean.match(/^> Level:.+$/m);
  if (!m) throw new Error('no summary or level line');
  const at = m.index + m[0].length;
  return `${clean.slice(0, at)}\n\n${text}\n\n${clean.slice(at).replace(/^\n+/, '')}`;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const fdm = process.argv[2];
  if (!fdm || !fs.existsSync(path.join(fdm, 'chapters'))) throw new Error('usage: fdm-readme-headers.mjs <frontend-design-mastery checkout>');
  const byChapter = new Map();
  for (const c of live) for (const ch of chaptersForCase(c, concepts, chapters)) byChapter.set(ch.num, [...(byChapter.get(ch.num) || []), c]);
  let n = 0;
  for (const ch of chapters) {
    const file = path.join(fdm, ch.dir, 'README.md');
    const before = fs.readFileSync(file, 'utf8');
    const after = withBlock(before, block(ch, (byChapter.get(ch.num) || []).slice(0, 4)));
    if (after !== before) { fs.writeFileSync(file, after); n++; }
  }
  console.log(`${n} READMEs updated, ${byChapter.size} chapters with cases`);
}
