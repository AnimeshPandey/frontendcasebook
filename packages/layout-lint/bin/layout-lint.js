#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { scan, worstCase, WIDTHS, VARIANTS } from '../index.js';

const HELP = `Usage: layout-lint <url...> [--widths 320,375,768,1440] [--worst-case <url-glob>] [--variants all|<name>,<name>] [--json]

Opens each URL in Chromium at each width and reports every element that makes the page
scroll sideways or hides text, with the cause and the Frontend Casebook case.

  --widths <list>      Viewport widths in px (default ${WIDTHS.join(',')}).
  --worst-case <glob>  Rewrite JSON responses matching this URL glob (e.g. "**/api/**")
                       into worst-case data, one pass per variant.
  --variants <list>    Which variants: "all" (default) or names from:
                       ${VARIANTS.join(', ')}.
  --json               Print the findings as JSON.

Needs Playwright with Chromium: npm i -D playwright && npx playwright install chromium`;

let args;
try {
  args = parseArgs({ allowPositionals: true, options: { widths: { type: 'string' }, 'worst-case': { type: 'string' }, variants: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
} catch (e) {
  console.error(`${e.message}\n\n${HELP}`);
  process.exit(2);
}
const { values: o, positionals: urls } = args;
if (o.help || !urls.length) {
  console.log(HELP);
  process.exit(o.help ? 0 : 2);
}
const widths = o.widths ? o.widths.split(',').map(Number) : WIDTHS;
if (widths.some((w) => !(w >= 200 && w <= 4000))) {
  console.error('--widths must be numbers from 200 to 4000.');
  process.exit(2);
}
const variants = !o['worst-case'] ? [null] : !o.variants || o.variants === 'all' ? VARIANTS : o.variants.split(',').map((s) => s.trim());

const require = createRequire(resolve('x.js'));
let chromium;
for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
  try {
    ({ chromium } = require(name));
    break;
  } catch {}
}
if (!chromium) {
  console.error('Playwright was not found in this project.\n\n' + HELP.split('\n').at(-1));
  process.exit(2);
}

const browser = await chromium.launch();
const results = [];
let failed = false;
try {
  for (const url of urls) {
    for (const variant of variants) {
      const page = await browser.newPage();
      try {
        if (variant) await worstCase(page, o['worst-case'], variant);
        await page.goto(url, { waitUntil: 'load' });
        results.push({ url, variant, findings: await scan(page, { widths }) });
      } catch (e) {
        console.error(`${url}${variant ? ` (${variant})` : ''}: ${e.message.split('\n')[0]}`);
        failed = true;
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}

const count = results.reduce((n, r) => n + r.findings.length, 0);
if (o.json) console.log(JSON.stringify(results, null, 2));
else {
  for (const r of results) {
    console.log(`\n${r.url}${r.variant ? `, worst case: ${r.variant}` : ''}`);
    if (!r.findings.length) console.log(`  No layout faults at ${widths.join(', ')} px.`);
    for (const f of r.findings) console.log(`  ✗ ${f.message}${f.case ? `\n    Case: ${f.case}` : ''}`);
  }
  console.log(`\n${count} layout ${count === 1 ? 'fault' : 'faults'}.`);
}
process.exit(failed ? 2 : count ? 1 : 0);
