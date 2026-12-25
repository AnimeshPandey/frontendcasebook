import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';

const src = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const PAGE = `<!doctype html><meta charset=utf-8>
<style>
  body { font: 16px/1.25 sans-serif; margin: 0 }
  .one { display: inline-block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 120px }
  .clamp { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; width: 120px }
  #fit { display: inline-block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
</style>
<span id=short class=one>Short</span><br>
<span id=long class=one>A name long enough to need an ellipsis at this width</span>
<div id=clamped class=clamp>Line one of five. Line two of five. Line three of five. Line four. Line five.</div>
<div id=unclamped class=clamp>Two words</div>
<span id=fit>Exactly as wide as itself</span>
<button id=b>Open</button><span id=t tabindex=0>Focusable text</span>
<script type=module>import * as T from '/index.js'; window.T = T; window.ready = true;</script>`;

const ENGINES = { chromium, firefox, webkit };
const pages = {};
before(async () => {
  for (const [name, type] of Object.entries(ENGINES)) {
    const browser = await type.launch();
    const page = await browser.newPage();
    await page.route('http://t.test/**', (r) => r.fulfill(r.request().url().endsWith('/index.js')
      ? { contentType: 'text/javascript', body: src } : { contentType: 'text/html', body: PAGE }));
    await page.goto('http://t.test/');
    await page.waitForFunction(() => window.ready);
    pages[name] = { browser, page };
  }
});
after(async () => { for (const { browser } of Object.values(pages)) await browser.close(); });

for (const name of Object.keys(ENGINES)) {
  test(`${name}: clipped by width or line clamp, not when it fits`, async () => {
    const { page } = pages[name];
    const r = await page.evaluate(() => {
      const fit = document.getElementById('fit');
      const w = document.createRange();
      w.selectNodeContents(fit);
      const exact = w.getBoundingClientRect().width;
      fit.style.width = `${exact}px`;
      const out = Object.fromEntries(['short', 'long', 'clamped', 'unclamped', 'fit'].map((id) => [id, window.T.isClipped(document.getElementById(id))]));
      fit.style.width = `${exact - 0.3}px`;
      out.subpixel = window.T.isClipped(fit);
      fit.style.padding = '0 7.5px';
      fit.style.width = `${exact + 15}px`;
      fit.style.boxSizing = 'border-box';
      out.padded = window.T.isClipped(fit);
      fit.removeAttribute('style');
      return out;
    });
    assert.deepEqual(r, { short: false, long: true, clamped: true, unclamped: false, fit: false, subpixel: true, padded: false });
  });

  test(`${name}: watchClipped follows width and text changes`, async () => {
    const { page } = pages[name];
    const seen = await page.evaluate(async () => {
      const el = document.getElementById('short');
      const out = [];
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const stop = window.T.watchClipped(el, (v) => out.push(v));
      await frame();
      el.textContent = 'Now this text is far too long for the box';
      await frame();
      el.style.width = '600px';
      await frame();
      stop();
      el.style.width = '10px';
      await frame();
      return out;
    });
    assert.deepEqual(seen, [false, true, false]);
  });

  test(`${name}: opens on keyboard focus, not on click or on script focus after a click`, async () => {
    const { page } = pages[name];
    const at = (id) => page.evaluate((i) => window.T.opensOnFocus(document.getElementById(i)), id);
    await page.click('#t');
    const click = await at('t');
    await page.click('#b');
    await page.evaluate(() => document.getElementById('t').focus());
    const scriptAfterClick = await at('t');
    await page.focus('#b');
    await page.keyboard.press('Tab');
    const tab = await at('t');
    assert.deepEqual({ click, scriptAfterClick, tab }, { click: false, scriptAfterClick: false, tab: true });
  });
}
