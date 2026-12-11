import { test, expect } from '@playwright/test';
import { readFileSync } from 'fs';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const THEMES = ['light', 'dark', 'sage', 'slate', 'dusk', 'high-contrast'];
const PAGES = [
  '/',
  '/writing/',
  '/library/',
  '/companies/',
  '/companies/ebay/',
  '/about/',
  '/search/',
  '/focus-visible-not-outline-none/',
  '/mcp-host-client-server/',
];

for (const url of PAGES) {
  test(`axe: ${url} has no WCAG 2.2 AA violations in any theme`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addScriptTag({ content: axeSource });
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
    const found: string[] = [];
    for (const theme of THEMES) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const { violations } = await page.evaluate(() =>
        (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
      );
      for (const v of violations) {
        for (const n of v.nodes.slice(0, 3)) found.push(`[${theme}] ${v.id}: ${n.target.join(' ')} ${n.any?.[0]?.message ?? ''}`);
      }
    }
    expect(found, found.join('\n')).toEqual([]);
  });
}
