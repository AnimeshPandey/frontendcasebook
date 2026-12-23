import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import tokens from '../../lib/tokens.js';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const fixture = (f: string) => path.join(__dirname, '..', 'fixtures', 'tools', f);
const { THEMES } = tokens;

test.use({ viewport: { width: 375, height: 812 } });

async function axeAllThemes(page: Page) {
  await page.evaluate(() => document.querySelectorAll('.tool details').forEach((d) => ((d as HTMLDetailsElement).open = true)));
  await page.addScriptTag({ content: axeSource });
  const found: string[] = [];
  for (const theme of THEMES) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    // Buttons fade their colours on a theme change; measure once that settles.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    const { violations } = await page.evaluate(() =>
      (window as any).axe.run(document.querySelector('.tool'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    for (const v of violations) for (const n of v.nodes.slice(0, 3)) found.push(`[${theme}] ${v.id}: ${n.target.join(' ')}`);
  }
  expect(found, found.join('\n')).toEqual([]);
}

function offSite(page: Page) {
  const urls: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) urls.push(r.url()); });
  return urls;
}

test('Lighthouse explainer lists a real report in its own order, links cases, and sends nothing anywhere', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/lighthouse/');
  await page.setInputFiles('[data-file]', fixture('lighthouse-13.json'));
  await expect(page.locator('[data-status]')).toHaveText('Read the report: 36 findings across 5 categories.');
  const first = page.locator('.tool-section').first().locator('.tool-finding').first();
  await expect(first.locator('.tool-finding__title')).toHaveText('Render-blocking requests');
  await expect(first.locator('.tool-case a')).toHaveAttribute('href', '/critical-css-myth/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('axe explainer merges two pages, groups by component and shows failing HTML as text', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/axe/');
  await page.setInputFiles('[data-file]', fixture('axe-two-pages.json'));
  await expect(page.locator('[data-status]')).toHaveText('Read the results: 14 rules failed on 29 elements across 2 pages.');
  const links = page.locator('.tool-finding', { hasText: 'Links must have discernible text' });
  await links.locator('.tool-more > summary').first().click();
  await expect(links.locator('.tool-code').first()).toContainText('<a href="/');
  expect(await page.locator('.tool-out a[href="/"] img').count()).toBe(0);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('a paste that is not JSON, or the wrong report, gets a plain reason', async ({ page }) => {
  await page.goto('/tools/lighthouse/');
  await page.locator('.tool-paste > summary').click();
  await page.fill('[data-paste]', 'not json at all');
  await page.click('[data-read]');
  await expect(page.locator('[data-status]')).toContainText('it is not valid JSON');
  await page.setInputFiles('[data-file]', fixture('axe-two-pages.json'));
  await expect(page.locator('[data-status]')).toContainText('This is not a Lighthouse report');
  await expect(page.locator('[data-out]')).toBeHidden();
});

test('the sample buttons load the shipped samples', async ({ page }) => {
  await page.goto('/tools/axe/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toContainText('14 rules failed');
});

test('the file picker is reachable by keyboard and named', async ({ page }) => {
  await page.goto('/tools/lighthouse/');
  const input = page.locator('[data-file]');
  await expect(input).toHaveAccessibleName(/Choose a report or drop it here/);
  await input.focus();
  await expect(page.locator('.tool-drop')).toHaveCSS('outline-style', 'solid');
});
