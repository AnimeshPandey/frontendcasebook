#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { capture, markdown, render } from '../index.js';

const HELP = `Usage:
  pr-shots capture --before <url> --after <url> --spec shots.json [--out shots]
                   [--before-cmd "<command>"] [--after-cmd "<command>"] [--time <ISO date>] [--base main] [--intro "<text>"]
  pr-shots render [--out shots] --urls <file with GitHub's image lines, or - for stdin>

capture  Screenshots each state in shots.json on both URLs at the same sizes, with animations
         frozen, and writes <out>/before-after.md. --before-cmd and --after-cmd start a server
         and wait for its URL; both are stopped at the end. --time fixes Date for both sides.
render   After you drop the PNGs into the pull request, paste the lines GitHub inserted into a
         file. render puts those URLs into before-after.md, ready for gh pr edit --body-file.

shots.json: [{ "name": "settings", "path": "/settings", "caption": "Settings page",
  "widths": [1440, 390], "waitFor": "main h1", "click": "#advanced", "clip": "form",
  "fullPage": false, "theme": "dark", "height": 900 }]

Needs Playwright with Chromium: npm i -D playwright && npx playwright install chromium`;

let args;
try {
  args = parseArgs({ allowPositionals: true, options: Object.fromEntries(['before', 'after', 'spec', 'out', 'before-cmd', 'after-cmd', 'time', 'base', 'intro', 'urls'].map((k) => [k, { type: 'string' }]).concat([['help', { type: 'boolean', short: 'h' }]])) });
} catch (e) {
  console.error(`${e.message}\n\n${HELP}`);
  process.exit(2);
}
const { values: o, positionals: [cmd] } = args;
const out = o.out ?? 'shots';
const mdFile = join(out, 'before-after.md');
if (o.help || !['capture', 'render'].includes(cmd)) {
  console.log(HELP);
  process.exit(o.help ? 0 : 2);
}

if (cmd === 'render') {
  if (!o.urls) { console.error('render needs --urls.'); process.exit(2); }
  const { text, missing } = render(readFileSync(mdFile, 'utf8'), readFileSync(o.urls === '-' ? 0 : o.urls, 'utf8'));
  writeFileSync(mdFile, text);
  if (missing.length) console.error(`No URL for: ${missing.join(', ')}`);
  else console.log(`${mdFile} now uses GitHub's URLs.`);
  process.exit(missing.length ? 1 : 0);
}

if (!o.before || !o.after || !o.spec) { console.error('capture needs --before, --after and --spec.'); process.exit(2); }
const states = JSON.parse(readFileSync(o.spec, 'utf8'));
if (!Array.isArray(states) || states.some((s) => !/^[a-z0-9][a-z0-9-]*$/i.test(s.name ?? ''))) {
  console.error('shots.json must be a list of states, each with a name of letters, digits and dashes.');
  process.exit(2);
}

// ponytail: kills the process group; on Windows stop the servers yourself
async function serve(command, url) {
  const child = spawn(command, { shell: true, stdio: ['ignore', 'ignore', 'inherit'], detached: true });
  for (const until = Date.now() + 120_000; Date.now() < until;) {
    if (child.exitCode !== null) throw new Error(`"${command}" exited with code ${child.exitCode}`);
    try { if ((await fetch(url)).status < 500) return child; } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${url} did not answer within 2 minutes of "${command}"`);
}
const stop = (child) => { try { process.kill(-child.pid); } catch {} };

const require = createRequire(resolve('x.js'));
let chromium;
for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
  try { ({ chromium } = require(name)); break; } catch {}
}
if (!chromium) { console.error('Playwright was not found in this project.\n\n' + HELP.split('\n').at(-1)); process.exit(2); }

const servers = [];
let code = 0;
try {
  if (o['before-cmd']) servers.push(await serve(o['before-cmd'], o.before));
  if (o['after-cmd']) servers.push(await serve(o['after-cmd'], o.after));
  const browser = await chromium.launch();
  try {
    const rows = await capture(browser, { before: o.before, after: o.after, states, out, time: o.time });
    writeFileSync(mdFile, markdown(rows, { intro: o.intro, base: o.base }));
    for (const r of rows) console.log(`${r.same ? 'SAME ' : '     '}${r.name} at ${r.width} px: ${r.before}, ${r.after}`);
    if (rows.some((r) => r.same)) console.error('SAME: both sides gave the same image. Either nothing changed there, or both URLs serve one build.');
    console.log(`\nOpen every PNG in ${out}/ before you share it. Then drop them into the pull request and run pr-shots render.`);
  } finally {
    await browser.close();
  }
} catch (e) {
  console.error(e.message.split('\n')[0]);
  code = 1;
} finally {
  servers.forEach(stop);
}
process.exit(code);
