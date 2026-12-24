// Usage: node scripts/measure-embed-heights.mjs [origin] [slug ...], against a built _site being served.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const origin = process.argv[2] || 'http://127.0.0.1:8776';
const out = new URL('../src/_data/embedHeights.json', import.meta.url);
const only = process.argv.slice(3);
const live = JSON.parse(readFileSync(new URL('../src/_data/manifest.json', import.meta.url), 'utf8')).cases.filter((c) => c.status === 'live').map((c) => c.slug);
const slugs = only.length ? only : live;
// A frame in a post column: phone widths less 16 px padding a side.
const widths = [288, 343, 736];
const b = await chromium.launch();
const res = only.length ? JSON.parse(readFileSync(out, 'utf8')) : {};

async function measure(slug, width) {
  const ctx = await b.newContext({ viewport: { width, height: 300 } });
  const p = await ctx.newPage();
  await p.goto(`${origin}/embed/${slug}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  await ctx.close();
  return h;
}

for (let i = 0; i < slugs.length; i += 6) {
  await Promise.all(slugs.slice(i, i + 6).map(async (slug) => {
    const hs = [];
    for (const w of widths) hs.push(await measure(slug, w));
    res[slug] = Math.max(...hs);
  }));
}
await b.close();
writeFileSync(out, JSON.stringify(Object.fromEntries(Object.entries(res).filter(([s]) => live.includes(s)).sort()), null, 0).replace(/,"/g, ',\n"') + '\n');
console.log(`${slugs.length} embeds measured, ${Object.keys(res).length} in the file`);
