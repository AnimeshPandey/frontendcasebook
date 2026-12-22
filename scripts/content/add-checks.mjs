// Adds a "Check yourself" chapter (three checks) before the takeaway of each case: node scripts/content/add-checks.mjs <dir of slug.json>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../..');

// Literal {{, {%, {# or #} in a question would be read as Nunjucks.
const lit = (s) => s.replace(/\{[{%#]|#\}/g, (m) => `{{ "${m}" }}`);

export function checkChapter(checks) {
  const boxes = checks.map((c, i) => `<div class="case-check" data-check="recall" data-level="${c.level}">
  <p class="case-check__kind">Question ${i + 1} of ${checks.length}</p>
  <p class="case-check__q">${lit(c.q)}</p>
  <div class="case-check__options">
${c.options.map((o, k) => `    <button class="case-check__opt"${k === c.correct ? ' data-correct' : ''}>${lit(o)}</button>`).join('\n')}
  </div>
  <p class="case-check__why">${lit(c.why)}</p>
</div>`);
  return `{# ── Chapter: Check yourself ── #}
<section class="case-chapter" data-chapter="check">
  <h2>Check yourself</h2>
${boxes.join('\n')}
</section>

`;
}

function main(dir) {
if (!dir) throw new Error('usage: add-checks.mjs <dir>');
let added = 0;
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const { slug, checks } = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const page = path.join(ROOT, 'src/cases', slug, 'index.njk');
  const src = fs.readFileSync(page, 'utf8');
  if (src.includes('data-chapter="check"')) continue;
  const at = src.search(/(\{#[^#]*#\}\s*\n)?<section class="case-chapter" data-chapter="takeaway"/);
  if (at < 0) throw new Error(`${slug}: no takeaway chapter`);
  fs.writeFileSync(page, src.slice(0, at) + checkChapter(checks) + src.slice(at));
  added++;
}
console.log(`Added a Check yourself chapter to ${added} case(s)`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2]);
