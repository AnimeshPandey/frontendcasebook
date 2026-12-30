// Records the traces behind /traces/. Each scenario is a small broken page and its repair, loaded
// in Chromium with a slowed processor while a DevTools performance trace runs. Writes
// src/_data/traceRecordings.json. The timings differ a little from machine to machine.
//
// Usage: node scripts/traces/record.mjs <a .ttf or .woff2 file for the font scenario>
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { scenarios } from './scenarios.mjs';

const fontFile = process.argv[2];
if (!fontFile) throw new Error('Pass a font file for the font scenario.');
const font = readFileSync(fontFile);
const picture = readFileSync(new URL('./picture.png', import.meta.url));
const SLOWDOWN = 4;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let current;
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  const file = path === '/' ? { type: 'text/html', body: current.html } : current.files?.[path.slice(1)];
  if (!file) return res.writeHead(404).end();
  await wait(file.delay ?? 100);
  const body = file.body === 'font' ? font : file.body === 'picture' ? picture : file.body;
  res.writeHead(200, { 'content-type': file.type, 'cache-control': 'no-store' }).end(body);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const MAIN = {
  ParseHTML: 'Parse HTML',
  EvaluateScript: 'Script',
  'v8.evaluateModule': 'Script',
  FunctionCall: 'Script',
  TimerFire: 'Timer',
  EventDispatch: 'Event',
  UpdateLayoutTree: 'Style',
  Layout: 'Layout',
  Paint: 'Paint',
};

// Events that touch or nearly touch become one bar, so hundreds of layouts stay readable. The bar
// keeps how much of it was busy and the longest single event, so joining never invents a long one.
function merge(events, gap) {
  const bars = [];
  for (const e of events.sort((a, b) => a.start - b.start)) {
    const last = bars.findLast((b) => b.label === e.label);
    if (last && e.start - (last.start + last.dur) <= gap) {
      last.dur = Math.max(last.dur, e.start + e.dur - last.start);
      last.count += 1;
      last.busy += e.dur;
      last.longest = Math.max(last.longest, e.dur);
    } else bars.push({ ...e, count: 1, busy: e.dur, longest: e.dur });
  }
  return bars;
}

function read(trace, fromClick) {
  const events = trace.traceEvents;
  const nav = events.find((e) => e.name === 'navigationStart' && e.args?.data?.documentLoaderURL?.startsWith(origin));
  if (!nav) throw new Error('no navigation in the trace');
  const { pid, tid } = nav;
  const click = events.find((e) => e.pid === pid && e.name === 'EventDispatch' && e.args?.data?.type === 'click');
  const zero = fromClick ? click.ts : nav.ts;
  const ms = (ts) => Math.round((ts - zero) / 100) / 10;

  const mine = events.filter((e) => e.pid === pid && e.tid === tid && e.ph === 'X' && MAIN[e.name] && e.ts >= zero);
  // The tool that drives the browser runs scripts of its own. Only the page's count.
  const scripted = ['EvaluateScript', 'v8.evaluateModule', 'FunctionCall'];
  const fromPage = (e) => (e.args?.data?.url ?? e.args?.fileName ?? '').startsWith(origin);
  const main = mine
    .filter((e) => !scripted.includes(e.name) || fromPage(e))
    // A click handler is inside its event, and the event bar already shows it.
    .filter((e) => !(e.name === 'EventDispatch' && e.args?.data?.type !== 'click'))
    .map((e) => ({ label: e.name === 'EventDispatch' ? 'Click' : MAIN[e.name], start: ms(e.ts), dur: (e.dur ?? 0) / 1000 }));

  const sent = new Map();
  const network = [];
  for (const e of events) {
    const id = e.args?.data?.requestId;
    if (e.name === 'ResourceSendRequest' && e.args.data.url.startsWith(origin)) sent.set(id, { url: e.args.data.url, ts: e.ts });
    if (e.name === 'ResourceFinish' && sent.has(id)) {
      const { url, ts } = sent.get(id);
      const path = new URL(url).pathname;
      if (ts >= zero && path !== '/favicon.ico') network.push({ label: path === '/' ? 'page' : path.slice(1), start: ms(ts), dur: Math.round((e.ts - ts) / 100) / 10, count: 1 });
    }
  }

  const marks = [];
  const fcp = events.find((e) => e.pid === pid && e.name === 'firstContentfulPaint' && e.ts >= zero);
  const lcp = events.filter((e) => e.pid === pid && e.name === 'largestContentfulPaint::Candidate' && e.ts >= zero).at(-1);
  const painted = main.filter((b) => b.label === 'Paint').sort((a, b) => a.start - b.start)[0];
  if (fromClick && painted) marks.push({ label: 'First paint after the click', at: painted.start });
  if (!fromClick && fcp) marks.push({ label: 'First Contentful Paint', at: ms(fcp.ts) });
  if (!fromClick && lcp) marks.push({ label: 'Largest Contentful Paint', at: ms(lcp.ts) });

  const bars = merge(main, 4)
    // Paint and Layout stay however short: the drills point at them.
    .filter((b) => b.dur >= 1 || ['Click', 'Paint', 'Layout'].includes(b.label))
    .map((b) => ({ label: b.label, count: b.count, ...Object.fromEntries(['start', 'dur', 'busy', 'longest'].map((k) => [k, Math.round(b[k] * 10) / 10])) }));
  return { main: bars, network: network.sort((a, b) => a.start - b.start), marks };
}

async function record(browser, page_, scenario) {
  current = page_;
  const page = await browser.newPage({ viewport: { width: 375, height: 700 } });
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN });
  await browser.startTracing(page, {
    categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'loading', 'rail'],
  });
  await page.goto(origin, { waitUntil: 'load' });
  if (scenario.click) {
    await page.waitForTimeout(500);
    await page.click(scenario.click);
  }
  await page.waitForFunction(() => document.body.dataset.done === 'yes', null, { timeout: 30000 });
  await page.waitForTimeout(500);
  const trace = JSON.parse((await browser.stopTracing()).toString());
  await page.close();
  return read(trace, Boolean(scenario.click));
}

const browser = await chromium.launch();
const recordings = { recorded: new Date().toISOString().slice(0, 10), browser: `Chromium ${browser.version()}`, slowdown: SLOWDOWN, traces: {} };
for (const scenario of scenarios) {
  recordings.traces[scenario.slug] = {
    broken: await record(browser, scenario.broken, scenario),
    fixed: await record(browser, scenario.fixed, scenario),
  };
  console.log(scenario.slug, JSON.stringify(recordings.traces[scenario.slug]));
}
await browser.close();
server.close();
writeFileSync(new URL('../../src/_data/traceRecordings.json', import.meta.url), JSON.stringify(recordings, null, 1) + '\n');
