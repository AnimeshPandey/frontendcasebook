import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import tokens from '../../lib/tokens.js';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const fixture = (f: string) => path.join(__dirname, '..', 'fixtures', 'tools', f);
const { THEMES } = tokens;

test.use({ viewport: { width: 375, height: 812 } });

async function axeAllThemes(page: Page, scope = '.tool') {
  await page.evaluate(() => document.querySelectorAll('.tool details').forEach((d) => ((d as HTMLDetailsElement).open = true)));
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: axeSource });
  const found: string[] = [];
  for (const theme of THEMES) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    // Buttons fade their colours on a theme change; measure once that settles.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    const { violations } = await page.evaluate((s) =>
      (window as any).axe.run(document.querySelector(s), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }), scope);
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

test('log explorer groups the sample, links cases and filters by text and time', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/logs/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Read the sample log: 1,929 entries in 11 groups, 796 of them errors.');
  await expect(page.locator('.tool-bar')).toHaveCount(24);
  await page.fill('[data-query]', 'dynamically imported');
  await expect(page.locator('[data-shown]')).toHaveText('Showing 1 of 11 groups: 71 entries.');
  await page.locator('.tool-row button').first().click();
  const dialog = page.locator('[data-dialog]');
  await expect(dialog.locator('.tool-case a')).toHaveAttribute('href', '/deploy-skew-chunk-404/');
  await expect(dialog.locator('a[href="/errors/#e-deploy-skew-chunk-404"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.fill('[data-query]', '');
  await page.selectOption('[data-when]', { index: 1 });
  await expect(page.locator('[data-shown]')).toContainText('Showing ');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  expect(urls).toEqual([]);
});

test('the log group list moves by arrow keys, past the rows drawn on screen', async ({ page }) => {
  await page.goto('/tools/logs/');
  const lines = Array.from({ length: 300 }, (_, i) => `2026-12-21T09:00:${String(i % 60).padStart(2, '0')}Z ERROR widget ${'abcdefghijklmnopqrstuvwxyz'[i % 26]}${'abcdefghijklmnopqrstuvwxyz'[Math.floor(i / 26) % 26]} failed`);
  await page.locator('.tool-paste > summary').click();
  await page.fill('[data-paste]', lines.join('\n'));
  await page.click('[data-read]');
  await expect(page.locator('[data-shown]')).toHaveText('Showing 300 of 300 groups: 300 entries.');
  expect(await page.locator('.tool-row').count()).toBeLessThan(60);
  await page.locator('.tool-row button').first().focus();
  await page.keyboard.press('End');
  await expect(page.locator('.tool-row:has(button:focus)')).toHaveAttribute('aria-posinset', '300');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.tool-row:has(button:focus)')).toHaveAttribute('aria-posinset', '299');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-dialog]')).toBeVisible();
});

test('log explorer passes axe in six themes, with a group open', async ({ page }) => {
  await page.goto('/tools/logs/');
  await page.click('[data-sample]');
  await expect(page.locator('.tool-row')).toHaveCount(11);
  await axeAllThemes(page);
  await page.locator('.tool-row button').first().click();
  await axeAllThemes(page, '[data-dialog]');
});

test('stack trace decoder maps the real Chrome sample back to the source line', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/stack/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Decoded 4 of 5 frames.');
  await expect(page.locator('.tool-frame__at').first()).toHaveText('cart.js:2:21');
  await expect(page.locator('.tool-src mark, mark.tool-src').first()).toContainText('return item.price.amount * item.quantity;');
  await expect(page.locator('.tool-out')).toContainText('No map for checkout.js.');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('HAR doctor finds the sample faults and downloads a copy with the secrets gone', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/har/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Read the HAR: 10 requests, 9 kinds of fault found.');
  await expect(page.locator('.tool-finding', { hasText: 'JavaScript files that returned 404' }).locator('.tool-case a')).toHaveAttribute('href', '/deploy-skew-chunk-404/');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-strip]')]);
  expect(download.suggestedFilename()).toBe('shop.redacted.har');
  const text = readFileSync(await download.path(), 'utf8');
  for (const s of ['demo_key_7f3a', 'demo-session-value-9b2', 'demo-refresh-value-c41', 'demo-password-not-real', 'eyJ']) expect(text).not.toContain(s);
  expect(JSON.parse(text).log.entries).toHaveLength(10);
  await expect(page.locator('[data-strip-status]')).toContainText('Downloaded. Removed ');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});
