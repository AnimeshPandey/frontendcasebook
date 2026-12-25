import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const sha = (b) => createHash('sha256').update(b).digest('hex');

export async function capture(browser, { before, after, states, out, height = 900, time }) {
  mkdirSync(out, { recursive: true });
  const rows = [];
  for (const s of states) {
    for (const width of s.widths ?? [1440]) {
      const row = { name: s.name, caption: s.caption ?? s.name, width };
      for (const [side, base] of [['before', before], ['after', after]]) {
        const ctx = await browser.newContext({ viewport: { width, height: s.height ?? height }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: s.theme ?? 'light' });
        try {
          const page = await ctx.newPage();
          if (time) await page.clock.setFixedTime(new Date(time));
          await page.goto(new URL(s.path ?? '/', base).href, { waitUntil: 'load' });
          if (s.waitFor) await page.locator(s.waitFor).first().waitFor();
          if (s.click) await page.locator(s.click).first().click();
          await page.evaluate(() => document.fonts?.ready);
          const target = s.clip ? page.locator(s.clip).first() : page;
          const png = await target.screenshot({ fullPage: !s.clip && !!s.fullPage, animations: 'disabled', caret: 'hide' });
          const file = `${s.name}-${side}-${width}.png`;
          writeFileSync(join(out, file), png);
          row[side] = file;
          row[`${side}Hash`] = sha(png);
        } finally {
          await ctx.close();
        }
      }
      row.same = row.beforeHash === row.afterHash;
      delete row.beforeHash;
      delete row.afterHash;
      rows.push(row);
    }
  }
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(rows, null, 2) + '\n');
  return rows;
}

export function markdown(rows, { intro = '', base = 'main' } = {}) {
  const lines = ['## Before and after', ''];
  if (intro) lines.push(intro, '');
  for (const r of rows) {
    lines.push(`**${r.caption}, ${r.width} px**`, '', `| Before (\`${base}\`) | After (this branch) |`, '| --- | --- |', `| ![${r.before.replace(/\.png$/, '')}](${r.before}) | ![${r.after.replace(/\.png$/, '')}](${r.after}) |`, '');
    if (r.same) lines.push('> Both images are byte for byte the same: nothing changed here, or both URLs serve the same build.', '');
  }
  return lines.join('\n');
}

export function render(md, pasted) {
  const urls = new Map();
  for (const m of pasted.matchAll(/!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)/g)) urls.set(m[1], m[2]);
  for (const m of pasted.matchAll(/<img\b[^>]*>/g)) {
    const alt = m[0].match(/\balt="([^"]*)"/)?.[1];
    const src = m[0].match(/\bsrc="(https:\/\/[^"]+)"/)?.[1];
    if (alt && src) urls.set(alt, src);
  }
  const missing = [];
  const text = md.replace(/!\[([^\]]*)\]\(([^)\s]+\.png)\)/g, (all, alt, file) => {
    const url = urls.get(alt) ?? urls.get(file);
    if (!url) missing.push(file);
    return url ? `![${alt}](${url})` : all;
  });
  return { text, missing };
}
