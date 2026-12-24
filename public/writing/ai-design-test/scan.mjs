#!/usr/bin/env node
// Usage: node scan.mjs <url> [...urls] [--json]. Needs Playwright in the current folder or PLAYWRIGHT_DIR.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const urls = args.filter((a) => !a.startsWith('--'));
if (!urls.length) { console.error('Usage: node scan.mjs <url> [...urls] [--json]'); process.exit(2); }

const require = createRequire(resolve(process.env.PLAYWRIGHT_DIR || '.', 'x.js'));
let chromium;
for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
  try { ({ chromium } = require(name)); break; } catch {}
}
if (!chromium) { console.error('Playwright not found here. Run from a folder that has it, or set PLAYWRIGHT_DIR.'); process.exit(2); }

const LIMITS = { families: 2, spacedCaps: 0, monoLabels: 0, accentedHeadings: 0, labelsAboveHeadings: 0, numberedLabels: 0, cards: 3, nestedCards: 0, middleDots: 0, arrows: 0, gradients: 0, busiestScreenWords: 80 };

function read() {
  const css = (e) => getComputedStyle(e);
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  const tidy = (s) => s.trim().replace(/\s+/g, ' ');
  const all = [...document.querySelectorAll('body *')].filter((e) => !e.closest('script,style,svg') && seen(e));
  const text = all.filter((e) => own(e).length > 1);
  const family = (e) => css(e).fontFamily.split(',')[0].replace(/["']/g, '');
  const heads = [...document.querySelectorAll('h1,h2')].filter(seen);
  const accented = heads.filter((h) => [...h.querySelectorAll('*')].some((s) => own(s).length > 1 && (css(s).color !== css(h).color || css(s).fontStyle !== css(h).fontStyle || family(s) !== family(h))));
  const labels = heads.map((h) => h.previousElementSibling).filter((p) => p && seen(p) && tidy(p.textContent).length < 40 && tidy(p.textContent) && parseFloat(css(p).fontSize) < 16).map((p) => tidy(p.textContent));
  const isCard = (e) => { const c = css(e); return parseFloat(c.borderRadius) >= 6 && parseFloat(c.borderTopWidth) > 0 && e.offsetWidth > 240 && e.offsetHeight > 90; };
  const cards = all.filter(isCard);
  const words = new Map();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n; (n = walk.nextNode()); ) {
    const e = n.parentElement;
    if (!n.data.trim() || e.closest('script,style,noscript') || !seen(e)) continue;
    const clip = e.closest('[hidden],[aria-hidden="true"]');
    for (const m of n.data.matchAll(/\S+/g)) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      const r = range.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + scrollY + r.height / 2;
      if (clip || r.width < 2 || x < 0 || x > innerWidth) continue;
      let cut = false;
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        if (css(a).overflow === 'visible' || css(a).display === 'inline') continue;
        const b = a.getBoundingClientRect();
        if (r.top + r.height / 2 > b.bottom || r.top + r.height / 2 < b.top || x > b.right || x < b.left) { cut = true; break; }
      }
      if (!cut) words.set(Math.floor(y / 900), (words.get(Math.floor(y / 900)) || 0) + 1);
    }
  }
  return {
    families: [...new Set(text.map(family))],
    spacedCaps: text.filter((e) => css(e).textTransform === 'uppercase' && parseFloat(css(e).letterSpacing) > 0.3).length,
    monoLabels: text.filter((e) => /mono|menlo|courier|consolas/i.test(family(e)) && !e.closest('pre,code,kbd,samp')).length,
    accentedHeadings: accented.map((h) => tidy(h.textContent)),
    labelsAboveHeadings: labels,
    numberedLabels: labels.filter((l) => /^0?\d{1,2}\b/.test(l)),
    cards: cards.length,
    nestedCards: cards.filter((c) => cards.some((o) => o !== c && o.contains(c))).length,
    middleDots: text.filter((e) => /\S\s*·\s*\S|^·$/.test(own(e))).length,
    arrows: text.filter((e) => /[→↗›»]/.test(own(e)) && (e.closest('a,button'))).length,
    gradients: all.filter((e) => /gradient/.test(css(e).backgroundImage)).length,
    busiestScreenWords: Math.max(0, ...words.values()),
    words: tidy(document.body.innerText).split(' ').length,
    pageHeight: document.documentElement.scrollHeight,
    sideways: document.documentElement.scrollWidth > innerWidth,
    background: css(document.body).backgroundColor,
  };
}

const browser = await chromium.launch();
const out = [];
for (const raw of urls) {
  const url = /^\w+:\/\//.test(raw) ? raw : `https://${raw}`;
  for (const width of [375, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const res = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(read);
    const count = (v) => (Array.isArray(v) ? v.length : v);
    const over = Object.keys(LIMITS).filter((k) => count(r[k]) > LIMITS[k]);
    out.push({ url, width, status: res?.status(), title: await page.title(), over, ...r });
    if (args.includes('--json')) { await page.close(); continue; }
    console.log(`\n${url} at ${width} px (${res?.status()}, "${out.at(-1).title}"): ${over.length} of ${Object.keys(LIMITS).length} over the limit`);
    for (const [k, v] of Object.entries(r)) console.log(`${over.includes(k) ? '  !' : '   '} ${k}: ${Array.isArray(v) ? `${v.length}${v.length ? ` (${v.join(' | ').slice(0, 160)})` : ''}` : v}${k in LIMITS ? `  [limit ${LIMITS[k]}]` : ''}`);
    await page.close();
  }
}
await browser.close();
if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
