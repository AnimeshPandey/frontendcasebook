// Every case page follows the case blueprint (src/_data/blueprints.json).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { caseFile, caseHtml } = require('../../lib/case-source.js');
const { checkCase } = require('../../lib/blueprint.js');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

const slugs = fs.readdirSync(path.join(ROOT, 'src/cases'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && caseFile(d.name)).map((d) => d.name);
const problems = slugs.map((s) => checkCase(s, caseHtml(s))).filter(Boolean);

if (problems.length) {
  console.error(`✗ ${problems.length} case(s) break the blueprint:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${slugs.length} case pages follow the case blueprint`);
