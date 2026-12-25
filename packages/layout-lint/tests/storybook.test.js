import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { scan, storybookStories, openStory } from '../index.js';

// A stand-in for a built Storybook, with the parts of Storybook 11's preview that layout-lint uses.
const INDEX = { v: 5, entries: {
  'card--default': { type: 'story', id: 'card--default', title: 'Card', name: 'Default' },
  'card--docs': { type: 'docs', id: 'card--docs', title: 'Card', name: 'Docs' },
  'title--long': { type: 'story', id: 'title--long', title: 'Title', name: 'Long' },
  'broken--throws': { type: 'story', id: 'broken--throws', title: 'Broken', name: 'Throws' },
} };
const ARGS = { 'card--default': { name: 'Ann Lee', count: 3 }, 'title--long': {}, 'broken--throws': {} };
const IFRAME = `<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px/1.4 sans-serif}.row{display:flex;gap:8px}</style>
<body class="sb-show-preparing-story"><div id="storybook-root"></div><pre id="error-message"></pre><script>
const id = new URLSearchParams(location.search).get('id');
const args = ${JSON.stringify(ARGS)}[id];
const handlers = {};
const channel = { on: (e, f) => (handlers[e] ??= new Set()).add(f), off: (e, f) => handlers[e]?.delete(f), emit: (e, p) => {
  if (e === 'updateStoryArgs') { Object.assign(args, p.updatedArgs); setTimeout(render, 30); }
} };
const render = () => {
  const root = document.querySelector('#storybook-root');
  if (id === 'broken--throws') { document.querySelector('#error-message').textContent = 'Cannot read properties of null'; document.body.className = 'sb-show-errordisplay'; return; }
  root.innerHTML = id === 'title--long' ? '<h1 style="white-space:nowrap">A heading far too long to fit a phone screen at all</h1>' : '<div class="row"><b>User</b><span class="name"></span></div>';
  if (id === 'card--default') root.querySelector('.name').textContent = args.name;
  document.body.className = 'sb-show-main';
  for (const f of handlers.storyRendered ?? []) f(id);
};
globalThis.__STORYBOOK_PREVIEW__ = { storyStoreValue: { args: { get: (s) => ({ ...${JSON.stringify(ARGS)}[s], ...args }) } } };
globalThis.__STORYBOOK_ADDONS_CHANNEL__ = channel;
setTimeout(render, 50);
</script>`;

let server;
let base;
let browser;
before(async () => {
  server = createServer((req, res) => {
    if (req.url === '/sb/index.json') return res.setHeader('content-type', 'application/json').end(JSON.stringify(INDEX));
    if (req.url.startsWith('/sb/iframe.html')) return res.setHeader('content-type', 'text/html').end(IFRAME);
    res.statusCode = 404;
    res.end();
  }).listen(0);
  base = `http://127.0.0.1:${server.address().port}/sb`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

test('lists the stories from index.json, not docs pages, and filters by id', async () => {
  const all = await storybookStories(base);
  assert.deepEqual(all.map((s) => s.name), ['Card / Default', 'Title / Long', 'Broken / Throws']);
  assert.equal(all[0].url, `${base}/iframe.html?id=card--default&viewMode=story`);
  assert.deepEqual((await storybookStories(`${base}/`, { only: ['TITLE'] })).map((s) => s.id), ['title--long']);
  await assert.rejects(storybookStories(`${base}/missing`), /returned 404/);
});

test('scans a story after it renders: the clean one passes and the long title is found', async () => {
  const [card, title] = await storybookStories(base);
  const page = await browser.newPage();
  await openStory(page, card);
  assert.equal(await page.textContent('.name'), 'Ann Lee');
  assert.deepEqual(await scan(page, { widths: [320] }), []);
  await openStory(page, title);
  const found = await scan(page, { widths: [320] });
  assert.ok(found.length && found[0].path.includes('h1'), JSON.stringify(found));
  await page.close();
});

test('worst-case args reach the story and break the card', async () => {
  const [card] = await storybookStories(base, { only: ['card'] });
  const page = await browser.newPage();
  await openStory(page, card, 'No spaces');
  assert.match(await page.textContent('.name'), /^q9Xc2LmP8vRt/);
  assert.ok((await scan(page, { widths: [320] })).some((f) => f.path.includes('span.name')));
  await openStory(page, card, 'Not Latin, with emoji');
  assert.match(await page.textContent('.name'), /李小龍/);
  await page.close();
});

test('a story that fails to render is an error, not a pass', async () => {
  const stories = await storybookStories(base, { only: ['broken'] });
  const page = await browser.newPage();
  await assert.rejects(openStory(page, stories[0]), /Broken \/ Throws did not render: Cannot read properties of null/);
  await page.close();
});
