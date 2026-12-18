// Usage: node scripts/measure-demo-heights.mjs [origin] [slug ...], against a built _site being served.
import { chromium } from '@playwright/test';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const origin = process.argv[2] || 'http://127.0.0.1:8776';
const site = new URL('../_site/', import.meta.url);
const out = new URL('../src/_data/demoHeights.json', import.meta.url);
const only = process.argv.slice(3);
const slugs = readdirSync(site).filter((d) => !only.length || only.includes(d)).filter((d) => existsSync(new URL(`${d}/index.html`, site)) && /<section class="case-demo"/.test(readFileSync(new URL(`${d}/index.html`, site), 'utf8')));
const bands = { n: [320], p: [375, 412], w: [768, 1280] };
const b = await chromium.launch();
const res = only.length ? JSON.parse(readFileSync(out, 'utf8')) : {};

async function measure(slug, width) {
  const ctx = await b.newContext({ viewport: { width, height: 900 }, isMobile: width < 768, hasTouch: width < 768 });
  const p = await ctx.newPage();
  await p.goto(`${origin}/${slug}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const h = await p.evaluate(() => document.querySelector('.case-demo__viewport')?.getBoundingClientRect().height || 0);
  await ctx.close();
  return Math.ceil(h);
}

for (let i = 0; i < slugs.length; i += 6) {
  await Promise.all(slugs.slice(i, i + 6).map(async (slug) => {
    const row = [];
    for (const k of ['n', 'p', 'w']) row.push(Math.max(...(await Promise.all(bands[k].map((w) => measure(slug, w))))));
    if (row.every(Boolean)) res[slug] = row;
  }));
}
await b.close();
writeFileSync(out, JSON.stringify(Object.fromEntries(Object.entries(res).sort()), null, 0).replace(/\],/g, '],\n') + '\n');
console.log(`${slugs.length} demos measured, ${Object.keys(res).length} in the file`);
