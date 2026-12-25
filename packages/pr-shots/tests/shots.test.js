import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { capture, markdown, render } from '../index.js';
import { handler } from './serve.js';

const bin = new URL('../bin/pr-shots.js', import.meta.url).pathname;
const serveJs = new URL('./serve.js', import.meta.url).pathname;
const widthOf = (file) => readFileSync(file).readUInt32BE(16);
const listen = (h) => new Promise((r) => { const s = createServer(h).listen(0, () => r(s)); });
const url = (s) => `http://127.0.0.1:${s.address().port}`;
let browser, a, b, dir;

before(async () => {
  browser = await chromium.launch();
  [a, b] = await Promise.all([listen(handler('#2563eb')), listen(handler('#dc2626'))]);
  dir = mkdtempSync(join(tmpdir(), 'pr-shots-'));
});
after(async () => {
  await browser.close();
  a.close();
  b.close();
  rmSync(dir, { recursive: true, force: true });
});

test('each state is captured on both sides at each width, and identical pairs are flagged', async () => {
  const out = join(dir, 'one');
  const rows = await capture(browser, { before: url(a), after: url(b), out, time: '2026-06-01T09:00:00Z', states: [
    { name: 'settings', caption: 'Settings page', widths: [1440, 390] },
    { name: 'spin', path: '/spin', widths: [800] },
  ] });
  assert.deepEqual(rows.map((r) => [r.name, r.width, r.same]), [['settings', 1440, false], ['settings', 390, false], ['spin', 800, true]]);
  for (const r of rows) for (const f of [r.before, r.after]) assert.equal(widthOf(join(out, f)), r.width, f);
  assert.deepEqual(JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')), rows);
  const md = markdown(rows);
  assert.match(md, /\*\*Settings page, 390 px\*\*[\s\S]*!\[settings-before-390\]\(settings-before-390\.png\)/);
  assert.equal(md.match(/byte for byte/g).length, 1);
});

test('render puts the URLs GitHub inserted in place of the local files', () => {
  const md = markdown([{ name: 'x', caption: 'X', width: 1440, before: 'x-before-1440.png', after: 'x-after-1440.png', same: false }]);
  const pasted = '![x-before-1440](https://github.com/user-attachments/assets/aaa)\n<img width="1440" height="900" alt="x-after-1440" src="https://github.com/user-attachments/assets/bbb" />';
  const r = render(md, pasted);
  assert.deepEqual(r.missing, []);
  assert.match(r.text, /!\[x-before-1440\]\(https:\/\/github\.com\/user-attachments\/assets\/aaa\) \| !\[x-after-1440\]\(https:\/\/github\.com\/user-attachments\/assets\/bbb\)/);
  assert.deepEqual(render(md, pasted.split('\n')[0]).missing, ['x-after-1440.png']);
});

test('the command starts both servers, captures, writes the markdown and stops them', async () => {
  const free = async () => { const s = await listen(() => {}); const p = s.address().port; s.close(); return p; };
  const [p1, p2] = [await free(), await free()];
  writeFileSync(join(dir, 'shots.json'), JSON.stringify([{ name: 'settings', caption: 'Settings page', widths: [1024] }]));
  const r = spawnSync(process.execPath, [bin, 'capture', '--before', `http://127.0.0.1:${p1}/`, '--after', `http://127.0.0.1:${p2}/`, '--spec', 'shots.json', '--out', 'out',
    '--before-cmd', `"${process.execPath}" "${serveJs}" ${p1} '#2563eb'`, '--after-cmd', `"${process.execPath}" "${serveJs}" ${p2} '#16a34a'`], { cwd: dir, encoding: 'utf8', env: { ...process.env, NODE_PATH: new URL('../node_modules', import.meta.url).pathname } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /settings at 1024 px: settings-before-1024\.png, settings-after-1024\.png/);
  assert.match(readFileSync(join(dir, 'out', 'before-after.md'), 'utf8'), /\| Before \(`main`\) \| After \(this branch\) \|/);
  await new Promise((r) => setTimeout(r, 300));
  for (const p of [p1, p2]) await assert.rejects(fetch(`http://127.0.0.1:${p}/`));
  writeFileSync(join(dir, 'urls.txt'), '![settings-before-1024](https://github.com/user-attachments/assets/1)\n![settings-after-1024](https://github.com/user-attachments/assets/2)');
  const rr = spawnSync(process.execPath, [bin, 'render', '--out', 'out', '--urls', 'urls.txt'], { cwd: dir, encoding: 'utf8' });
  assert.equal(rr.status, 0, rr.stderr);
  assert.match(readFileSync(join(dir, 'out', 'before-after.md'), 'utf8'), /assets\/1\) \| !\[settings-after-1024\]\(https:\/\/github\.com\/user-attachments\/assets\/2\)/);
});
