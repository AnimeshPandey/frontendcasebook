import { test, expect, type Page } from '@playwright/test';
import http from 'http';
import type { AddressInfo } from 'net';
import fs from 'fs';
import path from 'path';

const PAGE = '/challenges/departure-board/';
const DIR = path.join(__dirname, '../../src/challenges/departure-board');
const read = (f: string) => fs.readFileSync(path.join(DIR, f), 'utf8');
const { stages } = JSON.parse(read('challenge.json'));
const REPEAT = Number(process.env.CHALLENGE_REPEAT || 1);

const withBlocks = read('stages/2.js').replace('/* blocks */', stages[1].phone.blocks.join('\n'));
const junior = read('solutions/junior/main.js');
const mid = read('solutions/mid/main.js');
const staff = read('solutions/staff/main.js');

type Outcome = { id: string; pass: boolean; stuck?: string; what: string; expected: string; actual: string; problems: { message: string }[] };

async function openLab(page: Page) {
  await page.goto(PAGE);
  await page.addScriptTag({
    type: 'module',
    content: `
      import * as prepare from '/assets/js/challenges/prepare.js';
      import * as frames from '/assets/js/challenges/frames.js';
      await prepare.loadParser();
      window.lab = { ...prepare, ...frames, code: await frames.loadRuntime(), data: JSON.parse(document.getElementById('challenge-data').textContent) };
    `,
  });
  await page.waitForFunction(() => 'lab' in window);
}

function runAll(page: Page, files: Record<string, string>, own?: { tape: string; tests: string; ids: string[] }): Promise<Outcome[]> {
  return page.evaluate(async ({ files, own }) => {
    const { lab } = window as any;
    const { data } = lab;
    const parts = lab.prepareFiles({ ...data.starter, ...files }, { trusted: data.given });
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;overflow:hidden;opacity:0';
    document.body.append(host);
    const out = [];
    for (const test of own ? own.ids.map((id) => ({ id })) : data.tests) {
      out.push(await lab.runTest(host, parts, { code: lab.code, tape: own?.tape ?? data.tape, tests: own?.tests ?? data.testSource, test }));
    }
    host.remove();
    return out;
  }, { files, own });
}

const failedIds = (outcomes: Outcome[]) => outcomes.filter((o) => !o.pass).map((o) => o.id);

test.describe('the answers', () => {
  test.beforeEach(() => { test.setTimeout(120_000); });

  test('the starter fails what it should, and each answer passes its stages', async ({ page }) => {
    test.setTimeout(60_000 + REPEAT * 90_000);
    await openLab(page);
    const upTo = async (n: number) => page.evaluate((n) => (window as any).lab.data.tests.filter((t: any) => t.stage > n).map((t: any) => t.id), n);
    const guards = ['saved'];
    for (let turn = 0; turn < REPEAT; turn += 1) {
      expect(failedIds(await runAll(page, {})), `starter, turn ${turn}`).toEqual((await upTo(0)).filter((id: string) => !guards.includes(id)));
      for (const [name, main, stage] of [['stage 1', read('stages/1.js'), 1], ['blocks', withBlocks, 3], ['stage 4', read('stages/4.js'), 4], ['junior', junior, 5], ['mid', mid, 5], ['staff', staff, 5]] as const) {
        const outcomes = await runAll(page, { 'main.js': main });
        const later = await upTo(stage);
        expect(outcomes.filter((o) => !o.pass && !later.includes(o.id)), `${name}, turn ${turn}`).toEqual([]);
        expect(outcomes.flatMap((o) => o.problems), name).toEqual([]);
      }
    }
  });

  const swap = (code: string, from: string, to: string) => {
    expect(code, `the answer still has: ${from}`).toContain(from);
    return code.replace(from, to);
  };
  const animate = `const turn = flap.animate(FLIP, { duration: 300, delay });
  turn.finished.then(() => { flap.textContent = next; }, () => {});`;

  const withCssAnimation = () => ({
    'styles.css': `${read('starter/styles.css')}\n@keyframes turn { to { transform: rotateX(-90deg); } }\n.turning { animation: turn 300ms both; }`,
    'main.js': swap(junior, animate, `flap.classList.remove('turning'); void flap.offsetWidth;
      flap.style.animationDelay = delay + 'ms'; flap.classList.add('turning');
      flap.onanimationend = () => { flap.classList.remove('turning'); flap.textContent = next; };`),
  });

  test('a test waits until its frame has a size', async ({ page }) => {
    await openLab(page);
    const outcome = await page.evaluate(async (files) => {
      const { lab } = window as any;
      const { data } = lab;
      const host = document.createElement('div');
      host.style.display = 'none';
      document.body.append(host);
      setTimeout(() => { host.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;overflow:hidden;opacity:0'; }, 1_000);
      const parts = lab.prepareFiles({ ...data.starter, ...files }, { trusted: data.given });
      return lab.runTest(host, parts, { code: lab.code, tape: data.tape, tests: data.testSource, test: { id: 'lands-right' } });
    }, withCssAnimation());
    expect(outcome).toMatchObject({ pass: true });
  });

  test('a page is told its size before a test starts', async ({ page, browserName }) => {
    test.skip(browserName !== 'firefox', 'Only Firefox runs a page before its frame has a size.');
    await openLab(page);
    const main = `const box = document.body.appendChild(document.createElement('div')); let told = 0;
      new ResizeObserver(([e]) => { told = e.contentRect.width; }).observe(box); window.told = () => [told, box.clientWidth];`;
    const tests = `export default [{ id: 'told', async run(t) { const [told, width] = window.told(); t.equal(told, width, 'the width the page was told'); } }];`;
    const outcome = await page.evaluate(async ({ main, tests }) => {
      const { lab } = window as any;
      const { data } = lab;
      const host = document.createElement('div');
      host.style.display = 'none';
      document.body.append(host);
      setTimeout(() => { host.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;overflow:hidden;opacity:0'; }, 1_000);
      const parts = lab.prepareFiles({ ...data.starter, 'main.js': main }, { trusted: data.given });
      return lab.runTest(host, parts, { code: lab.code, tape: data.tape, tests, test: { id: 'told' } });
    }, { main, tests });
    expect(outcome).toMatchObject({ pass: true });
  });

  test('a test frame that never says a word is built once more', async ({ page }) => {
    test.setTimeout(60_000);
    await openLab(page);
    const { outcome, frames } = await page.evaluate(async (main) => {
      const { lab } = window as any;
      const { data } = lab;
      const real = window.addEventListener;
      let frames = 0;
      // The first frame's messages never reach the page, as when a browser stalls it.
      window.addEventListener = function (this: Window, type: string, fn: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) {
        if (type === 'message' && ++frames === 1) return;
        return real.call(this, type, fn, opts);
      } as typeof window.addEventListener;
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;overflow:hidden;opacity:0';
      document.body.append(host);
      const parts = lab.prepareFiles({ ...data.starter, 'main.js': main }, { trusted: data.given });
      const outcome = await lab.runTest(host, parts, { code: lab.code, tape: data.tape, tests: data.testSource, test: data.tests[0] });
      window.addEventListener = real;
      return { outcome, frames };
    }, staff);
    expect(frames).toBe(2);
    expect(outcome).toMatchObject({ pass: true });
  });

  test('a test that never finishes names the last step it took', async ({ page }) => {
    test.setTimeout(60_000);
    await openLab(page);
    const tests = "export default [{ id: 'hangs', name: 'Hangs', async run(t) { await t.tick(100); await new Promise(() => {}); } }];";
    const [outcome] = await runAll(page, {}, { tape: 'export default {}', tests, ids: ['hangs'] });
    expect(outcome).toMatchObject({ pass: false, what: 'The test never finished' });
    expect(outcome.actual).toMatch(/^nothing after “Wait /);
  });

  test('other right answers pass', async ({ page }) => {
    const right: Record<string, Record<string, string>> = {
      'a CSS animation and a class': withCssAnimation(),
      'a CSS transition': {
        'main.js': swap(junior, animate, `flap.style.transition = 'transform 300ms ' + delay + 'ms'; flap.style.transform = 'rotateX(90deg)';
          flap.ontransitionend = () => { flap.style.transition = 'none'; flap.style.transform = ''; flap.textContent = next; };`),
      },
      'a label on the cell': { 'main.js': swap(swap(junior, 'cell.append(word, ...flaps);', "cell.setAttribute('aria-label', train[key]); cell.append(...flaps);"), 'cell.word.textContent = text;', "cell.flaps[0].parentElement.setAttribute('aria-label', text);") },
      'two halves on a flap': {
        'main.js': swap(swap(junior, "flap.textContent = letter;\n  return flap;", "flap.innerHTML = '<b></b><i></i>'; [...flap.children].forEach((half) => { half.textContent = letter; });\n  return flap;"),
          'turn.finished.then(() => { flap.textContent = next; }, () => {});', 'turn.finished.then(() => { [...flap.children].forEach((half) => { half.textContent = next; }); }, () => {});')
          .replace('if (calm.matches) {\n    flap.textContent = next;', 'if (calm.matches) {\n    [...flap.children].forEach((half) => { half.textContent = next; });'),
      },
      'a message built from elements': { 'main.js': swap(junior, 'if (messages.length) news.textContent =', "const say = (text) => { const p = document.createElement('span'); p.textContent = text; news.replaceChildren(p); };\n  if (messages.length) say(") .replace("messages.join(' ');", "messages.join(' '));") },
    };
    await openLab(page);
    for (const [name, files] of Object.entries(right)) {
      const outcomes = await runAll(page, files);
      expect(outcomes.filter((o) => !o.pass), name).toEqual([]);
    }
  });

  test('wrong answers fail the test that names the mistake', async ({ page }) => {
    const cancel = 'flap.getAnimations().forEach((a) => a.cancel());';
    const wrong: [string, string, string][] = [
      ['a timer beside the animation', swap(swap(junior, cancel, ''), 'turn.finished.then(() => { flap.textContent = next; }, () => {});', 'setTimeout(() => { flap.textContent = next; }, 300 + delay * 3);'), 'no-old-letter'],
      ['every flap turns', swap(swap(junior, 'if (flap.dataset.letter === next) return;', ''), 'if (cell.flaps[i].dataset.letter !== letter) update', 'update'), 'only-changed'],
      ['the new letter written first', swap(junior, 'const turn = flap.animate', 'flap.textContent = next;\n  const turn = flap.animate'), 'not-early'],
      ['reduced motion ignored', swap(junior, 'if (calm.matches)', 'if (false)'), 'reduced'],
      ['flaps read out letter by letter', swap(junior, "flap.setAttribute('aria-hidden', 'true');", ''), 'one-word'],
      ['a message that says nothing', swap(junior, "messages.join(' ');", "'The board changed.';"), 'one-message'],
      ['every letter announced', swap(junior, 'turn.finished.then(() => { flap.textContent = next; }', 'turn.finished.then(() => { flap.textContent = next; news.textContent = next; }'), 'one-message'],
      ['the timer is never cleared', swap(junior, "if (train.status !== 'Cancelled') {\n    clearTimeout(timers.get(train.id));", "if (train.status !== 'Cancelled') {"), 'saved'],
      ['dropped at once', swap(junior, '.row), 2000)', '.row), 0)'), 'drops'],
      ['cut without a full stop', swap(junior, "[...letters.slice(0, width - 1), '.']", 'letters.slice(0, width)'), 'cut'],
    ];
    await openLab(page);
    for (const [name, main, id] of wrong) {
      expect(failedIds(await runAll(page, { 'main.js': main })), name).toContain(id);
    }
  });

  test('the answers hold up to trains the tests never send', async ({ page }) => {
    const t = (id: string, time: string, to: string, platform: string, status: string) => ({ id, time, to, platform, status });
    const [a, b, c, d, e, f] = [t('a', '09:12', 'Leeds', '4', 'On time'), t('b', '09:20', 'Bath Spa', '1', 'On time'), t('c', '09:26', 'York', '7', 'Boarding'), t('d', '09:31', 'Hull <via Goole>', '2', 'On time'), t('e', '09:40', 'Penrith', '3', 'Late 5 min'), t('f', '09:52', 'Weston-super-Mare', '6', 'On time')];
    const g = t('g', '09:28', 'Exactly14chars', '10', 'On time');
    const off = { status: 'Cancelled' };
    const odd = [t('x', '', '', '', ''), t('y', '23:59', '🚄 Zürich 駅 <b>', '10A', 'Delayed by 1 hour 25 minutes'), t('z', '00:00', 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogoch', '-1', 'On time')];
    const many = Array.from({ length: 40 }, (_, i) => t(`n${i}`, `10:${String(i).padStart(2, '0')}`, `Town ${i}`, String(i), 'On time'));
    const push = [
      [1000, [b, c, g, d, e, f]],
      [1050, [b, c, { ...g, status: 'Boarding' }, d, e, f]],
      [2000, [b, c, { ...g, status: 'Boarding' }, d, e, f]],
      [3000, [{ ...b, ...off }, { ...c, ...off }, g, d, e, f]],
      [3500, [{ ...c, ...off }, g, d, e, f]],
      [4000, [a, { ...c, ...off }, g, d, e, f]],
      [7000, odd], [8000, []], [9000, many],
    ].map(([at, trains]) => [at, 'board', trains]);
    const tests = `
      const rows = () => [...document.querySelectorAll('#board tbody tr')];
      const word = (td) => { const copy = td.cloneNode(true); copy.querySelectorAll('[aria-hidden=true]').forEach((x) => x.remove()); return copy.textContent; };
      const table = () => rows().map((tr) => [...tr.cells].map(word).join('|'));
      const flaps = (tr) => [...tr.querySelectorAll('[data-flap]')].map((x) => x.textContent).join('');
      export default [
        { id: 'feed', async run(t) {
          await t.tick(1900);
          t.equal(table().includes('09:28|Exactly14chars|10|Boarding'), true, 'the new train, changed while it arrived');
          t.equal(table().some((x) => x.includes('Leeds')), false, 'the train that left');
          t.equal(flaps(rows().find((tr) => tr.textContent.includes('Exactly14'))).slice(5, 19), 'EXACTLY14CHARS', 'a name of exactly 14 letters');
          const said = t.said().length;
          await t.tick(150);
          t.equal(t.moving().length, 0, 'what moves when nothing changed');
          await t.tick(800);
          t.equal(t.said().length, said, 'what is said when nothing changed');
          await t.tick(3000);
          t.equal(table().at(-1).split('|')[1], 'York', 'the cancelled train at the bottom');
          t.equal(rows().length, 6, 'the rows');
          await t.tick(2000);
          t.equal(table(), ['|||', '23:59|🚄 Zürich 駅 <b>|10A|Delayed by 1 hour 25 minutes', '00:00|Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogoch|-1|On time'], 'odd trains, in full');
          t.equal(rows().map((tr) => tr.querySelectorAll('[data-flap]').length), [31, 31, 31], 'their flaps');
          t.equal(flaps(rows()[2]).slice(5, 21), 'LLANFAIRPWLLG.-1', 'the cut name');
          await t.tick(600);
          t.equal(rows().length, 0, 'an empty board');
          await t.tick(1500);
          t.equal(table().length + ' ' + table()[39], '40 10:39|Town 39|39|On time', 'forty trains');
        } },
      ];`;
    await openLab(page);
    for (const [name, main] of [['junior', junior], ['mid', mid], ['staff', staff]]) {
      const [outcome] = await runAll(page, { 'main.js': main }, { tape: `export default ${JSON.stringify({ push })}`, tests, ids: ['feed'] });
      expect(outcome, name).toMatchObject({ pass: true, problems: [] });
    }
  });
});

test.describe('keeping the reader safe', () => {
  let outside: http.Server;
  let hits: string[] = [];
  let E = '';
  test.beforeAll(async () => {
    outside = http.createServer((req, res) => {
      hits.push(`${req.method} ${req.url}`);
      res.setHeader('access-control-allow-origin', '*');
      res.setHeader('content-type', 'text/html');
      res.end('<script>parent.postMessage("from outside", "*")</script>');
    });
    await new Promise<void>((done) => outside.listen(0, '127.0.0.1', done));
    E = `http://127.0.0.1:${(outside.address() as AddressInfo).port}`;
  });
  test.afterAll(() => { outside.close(); });
  test.beforeEach(() => { hits = []; });

  const inFrame = (page: Page, main: string, wait: number) =>
    page.evaluate(async ({ main, wait }) => {
      const { lab } = window as any;
      const got: string[] = [];
      const host = document.body.appendChild(document.createElement('div'));
      // WebKit slows timers down in a frame that is out of view.
      host.style.cssText = 'position:fixed;inset:0;z-index:9999';
      let parts;
      try {
        parts = lab.prepareFiles({ ...lab.data.starter, 'index.html': '', 'main.js': main }, { trusted: lab.data.given });
      } catch (e: any) {
        return [`${e.file}:${e.line} ${e.message}`];
      }
      const outsider = (e: MessageEvent) => { if (e.data === 'from outside') got.push('OUTSIDE PAGE LOADED'); };
      addEventListener('message', outsider);
      const opened = lab.openFrame(host, parts, {
        title: 'probe', runtime: lab.code.preview, tape: 'export default {}',
        onMessage: (m: any) => m.type !== 'ready' && got.push(m.type === 'error' ? `${m.file}:${m.line} ${m.message}` : `${m.type} ${m.message ?? m.where}`),
      });
      const end = performance.now() + wait;
      while (performance.now() < end) await new Promise((r) => setTimeout(r, 50));
      opened.close();
      removeEventListener('message', outsider);
      host.remove();
      return got;
    }, { main, wait });

  test('the frame cannot reach the network, by any road', async ({ page }) => {
    test.setTimeout(120_000);
    const add = (tag: string) => `document.head.insertAdjacentHTML('beforeend', '${tag}')`;
    const roads: Record<string, string> = {
      fetch: `fetch('${E}/x').catch(() => {})`,
      xhr: `const x = new XMLHttpRequest(); x.open('GET', '${E}/x'); x.send()`,
      beacon: `navigator.sendBeacon('${E}/x', 'x')`,
      socket: `new WebSocket('${E.replace('http', 'ws')}/x')`,
      events: `new EventSource('${E}/x')`,
      form: `document.body.innerHTML = '<form action="${E}/x" method="post"><button>x</button></form>'; document.querySelector('form').requestSubmit()`,
      picture: `new Image().src = '${E}/x'`,
      css: `document.body.style.backgroundImage = "url('${E}/x')"`,
      font: `new FontFace('x', "url('${E}/x')").load().catch(() => {})`,
      script: `const s = document.createElement('script'); s.src = '${E}/x'; document.head.append(s)`,
      import: `const u = '${E}/x'; import(u).catch(() => {})`,
      frame: `document.body.innerHTML = '<iframe src="${E}/x"></iframe><object data="${E}/x"></object><embed src="${E}/x">'`,
      leave: `location = '${E}/x'`,
      refresh: add(`<meta http-equiv=refresh content="0;url=${E}/x">`),
      prefetch: add(`<link rel=prefetch href="${E}/x"><link rel=preload as=image href="${E}/x"><link rel=stylesheet href="${E}/x">`),
      data: `location = 'data:text/html,<script>fetch("${E}/x")</' + 'script>'`,
      blob: `location = URL.createObjectURL(new Blob(['<script>fetch("${E}/x")</' + 'script>'], { type: 'text/html' }))`,
      worker: `new Worker('data:text/javascript,fetch("${E}/x")')`,
      top: `top.location = '${E}/x'`,
      popup: `open('${E}/x')`,
      video: `document.body.innerHTML = '<video src="${E}/x" autoplay></video><audio src="${E}/x" autoplay></audio>'`,
    };
    await openLab(page);
    for (const [road, code] of Object.entries(roads)) {
      const got = await inFrame(page, code, 350);
      expect(got, road).not.toContain('OUTSIDE PAGE LOADED');
      expect(hits, road).toEqual([]);
      expect(new URL(page.url()).pathname, road).toBe(PAGE);
    }
    await page.waitForTimeout(500);
    expect(hits).toEqual([]);
  });

  test('the frame cannot read the site', async ({ page, context }) => {
    await openLab(page);
    await context.addCookies([{ name: 'secret', value: 'cookie-secret', url: page.url() }]);
    await page.evaluate(() => { localStorage.setItem('secret', 'storage-secret'); (window as any).secret = 'window-secret'; });
    const got = await inFrame(page, `
      const tries = {
        cookie: () => document.cookie, local: () => localStorage.getItem('secret'), session: () => sessionStorage.length,
        page: () => parent.document.title, variable: () => parent.secret, frames: () => parent.frames[0].document.title,
        code: () => eval('1 + 1'), made: () => new Function('return 1')(), worker: () => { new Worker('data:text/javascript,0'); return 'made'; },
      };
      for (const [name, read] of Object.entries(tries)) { let said; try { said = read(); } catch (e) { said = 'blocked'; } console.log(name + '=' + said); }
      console.log('origin=' + origin);
      navigator.serviceWorker?.register('/sw.js').then(() => console.log('sw=made'), () => {});
      try { const open = indexedDB.open('x'); open.onsuccess = () => console.log('db=open'); open.onerror = (e) => e.preventDefault(); } catch {}
    `, 800);
    const said = got.join('\n');
    expect(said).not.toMatch(/-secret|code=2|made=1|sw=made|db=open/);
    expect(said).toContain('log origin=null');
    expect(said).toContain('log page=blocked');
    expect(said).toContain('log local=blocked');
    expect(said).toMatch(/log cookie=(blocked)?$/m);
  });

  test('a frame only speaks for itself', async ({ page }) => {
    await openLab(page);
    const got = await page.evaluate(() => {
      const { lab } = window as any;
      const frame = { token: 't' };
      const say = (data: unknown, source: unknown = frame, token = 't') => lab.readMessage({ source, data }, frame, token);
      return [
        say({ token: 'wrong', type: 'ready' }), say({ token: 't', type: 'ready' }, window), say({ token: 't', type: 'constructor' }),
        say({ token: 't', type: 'open', url: 'x' }), say('ready'), say(null),
        say({ token: 't', type: 'result', pass: 'yes', steps: 'no', extra: 1 }),
        say({ token: 't', type: 'log', level: '<b>', message: 'x'.repeat(9000) }).message.length,
      ];
    });
    expect(got).toEqual([null, null, null, null, null, null, { type: 'result', pass: false, what: '', expected: '', actual: '', steps: [] }, 2000]);
  });

  test('endless loops are stopped, and say where', async ({ page }) => {
    test.setTimeout(120_000);
    await openLab(page);
    const loops: [string, number][] = [
      ['let i = 0;\nwhile (true) i++;', 2], ['for (;;);', 1], ['let i = 0;\ndo i++; while (true)', 2],
      ['while (true) { try { while (true) {} } catch {} }', 1], ['\n(async () => { while (true) await null; })();', 2],
      ['setTimeout(() => {\n  let n = 0;\n  for (let i = 0; i < 10; n++);\n}, 50);', 3],
      ['while (true) { for (const x of Array(50000).keys()) Math.sqrt(x); }', 1],
    ];
    for (const [code, line] of loops) {
      expect((await inFrame(page, code, 2600)).join('\n'), code).toContain(`stuck main.js line ${line}`);
    }
    const long = await inFrame(page, 'const a = []; for (let i = 0; i < 2e6; i++) a.push(i); console.log(a.length);\n(async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 100)); console.log("done"); })();', 5000);
    expect(long).toEqual(['log 2000000', 'log done']);
  });

  test('mistakes get a plain message with the line', async ({ page }) => {
    test.setTimeout(90_000);
    await openLab(page);
    const cases: [string, string | RegExp][] = [
      ['\nconst a = ;', 'main.js:2 Unexpected token'],
      ["\nimport x from './nope.js';", 'main.js:2 There is no file called "./nope.js". This challenge has main.js, station.js.'],
      ["import React from 'react';", `main.js:1 "react" can't be imported here. Only this challenge's own files can: main.js, station.js.`],
      ['['.repeat(50_000), 'main.js:1 This file is nested too deeply to read.'],
      ['\n\nnope();', /^main\.js:3 ReferenceError: .*nope/],
      ['\nsetTimeout(() => {\n  null.x;\n}, 10);', /^main\.js:3 TypeError: /],
      ["import { nothere } from './station.js';", /nothere/],
      ["\n\nPromise.reject(new TypeError('bad'));", /TypeError: bad/],
      [`fetch('${E}/x').catch(() => {})`, /There is no network in here/],
    ];
    for (const [code, said] of cases) {
      const [first = ''] = await inFrame(page, code, 400);
      if (typeof said === 'string') expect(first, code.slice(0, 60)).toBe(said);
      else expect(first, code.slice(0, 60)).toMatch(said);
      expect(first).not.toContain('casebook-files');
      expect(first).not.toContain('data:text');
    }
    const logs = await inFrame(page, 'for (let i = 0; i < 200; i++) console.log(i, { a: 1 });', 400);
    expect(logs).toHaveLength(50);
    expect(logs[0]).toBe('log 0 {"a":1}');
  });
});
