import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { scan, settle, worstCase, expectNoLayoutFaults, VARIANTS } from '../index.js';

const HEAD = '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px/1.4 sans-serif}</style>';
const PAGES = {
  '/broken': `${HEAD}<style>.row{display:flex;gap:8px}.name{white-space:nowrap}</style>
    <h1 class="title">Supercalifragilisticexpialidociousandthensomemoreletters</h1>
    <div class="row"><p class="name">Quarterly revenue for the northern region and its partners</p><span>ok</span></div>`,
  '/clean': `${HEAD}<h1>A short title</h1><p>Plain text that wraps the way text should.</p>`,
  '/clipped': `${HEAD}<style>.box{width:120px;overflow:hidden;white-space:nowrap}</style><p class="box">A label far longer than its box</p>`,
  '/user': `${HEAD}<style>.card{display:flex;gap:8px}</style><body aria-busy="true"><div class="card"><b>Name</b><span class="name"></span></div>
    <script>fetch('/api/user').then((r) => r.json()).then((u) => { document.querySelector('.name').textContent = u.name; document.body.removeAttribute('aria-busy'); });</script>`,
  '/never': `${HEAD}<script>setInterval(() => document.body.append(document.createElement('i')), 40);</script>`,
};
const API = { name: 'Ann Lee', email: 'ann@example.com', items: [{ id: '1', title: 'First' }] };

let server;
let base;
let browser;
before(async () => {
  server = createServer((req, res) => {
    if (req.url === '/api/user') return res.setHeader('content-type', 'application/json').end(JSON.stringify(API));
    res.setHeader('content-type', 'text/html').end(PAGES[req.url] ?? 'not found');
  }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open(path, variant) {
  const page = await browser.newPage();
  if (variant) await worstCase(page, '**/api/**', variant);
  await page.goto(base + path);
  return page;
}

test('a broken page: each culprit, its cause and its case', async () => {
  const page = await open('/broken');
  const found = await scan(page, { widths: [320] });
  const title = found.find((f) => f.path === 'h1.title');
  assert.equal(title.id, 'word');
  assert.equal(title.case, 'https://frontendcasebook.com/horizontal-scroll-one-pixel/');
  assert.match(title.message, /^At 320px the page scrolls \d+px sideways: h1\.title is \d+px past the edge\. A long word/);
  assert.deepEqual(found.find((f) => f.path.endsWith('p.name')).causes, ['flex', 'nowrap']);
  await page.close();
});

test('a clean page has no faults at any width', async () => {
  const page = await open('/clean');
  assert.deepEqual(await scan(page), []);
  await expectNoLayoutFaults(page);
  await page.close();
});

test('text hidden by overflow: hidden with no ellipsis is reported', async () => {
  const page = await open('/clipped');
  const found = await scan(page, { widths: [375] });
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 'cut');
  assert.match(found[0].message, /p\.box hides \d+px of text with overflow: hidden and no ellipsis/);
  await assert.rejects(expectNoLayoutFaults(page, { widths: [375] }), /^Error: 1 layout fault:\n- At 375px/);
  await page.close();
});

test('worst-case data breaks a layout the real data does not', async () => {
  const real = await open('/user');
  assert.deepEqual(await scan(real, { widths: [320] }), []);
  await real.close();
  const worst = await open('/user', 'No spaces');
  const found = await scan(worst, { widths: [320] });
  assert.ok(found.some((f) => f.path.endsWith('span.name') && f.causes.includes('word')), JSON.stringify(found));
  await worst.close();
  assert.ok(VARIANTS.length >= 10);
  await assert.rejects(worstCase(await browser.newPage(), '**', 'Nope'), /no variant "Nope"/);
});

test('settle fails a page that never stops changing, instead of measuring it half drawn', async () => {
  const page = await open('/never');
  await assert.rejects(settle(page, { timeout: 1200 }), /never settled in 1200 ms/);
  await page.close();
});

const cli = (...args) => new Promise((done) => {
  const p = spawn(process.execPath, [new URL('../bin/layout-lint.js', import.meta.url).pathname, ...args], { cwd: new URL('..', import.meta.url).pathname });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (status) => done({ status, out }));
});

test('the command exits 1 with the faults, 0 on a clean page, and runs worst-case variants', async () => {
  const broken = await cli(`${base}/broken`, '--widths', '320');
  assert.equal(broken.status, 1, broken.out);
  assert.match(broken.out, /Case: https:\/\/frontendcasebook\.com\/horizontal-scroll-one-pixel\//);
  assert.equal((await cli(`${base}/clean`, '--widths', '320,1440')).status, 0);
  const worst = await cli(`${base}/user`, '--widths', '320', '--worst-case', '**/api/**', '--variants', 'No spaces,One letter', '--json');
  assert.equal(worst.status, 1, worst.out);
  const [spaces, letter] = JSON.parse(worst.out);
  assert.equal(spaces.variant, 'No spaces');
  assert.ok(spaces.findings.length > 0);
  assert.deepEqual(letter.findings, []);
});
