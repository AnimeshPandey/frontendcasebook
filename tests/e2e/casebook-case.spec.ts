import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

const FLAGSHIP = '/fetch-race-abort/';

test.describe('Casebook case page', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('flagship case loads with chapters and coach', async ({ page }) => {
    await page.goto(FLAGSHIP);
    await expect(page.locator('.case-cover__title')).toBeVisible();
    await expect(page.locator('.case-chapter[data-chapter="hook"]')).toBeVisible();
    await expect(page.locator('.casey-coach').first()).toBeVisible();
    await expect(page.locator('#case-continue')).toBeVisible();
  });

  test('a line under the title says the story is made up and links to the references', async ({ page }) => {
    await page.goto(FLAGSHIP);
    const note = page.locator('.case-cover__note');
    await expect(note).toContainText('The team and its numbers are made up to show the problem. Sources are in the references.');
    await note.getByRole('link', { name: 'references' }).click();
    await expect(page.locator('#references h3')).toBeInViewport();
  });

  test('the byline asks readers for their bug and links to the contact form', async ({ page }) => {
    await page.goto(FLAGSHIP);
    const ask = page.locator('.case-byline').getByRole('link', { name: 'Send it in' });
    await expect(page.locator('.case-byline')).toContainText('leaving out company names and code');
    await ask.click();
    await expect(page).toHaveURL(/\/about\/#contact$/);
    await expect(page.locator('#contact')).toBeInViewport();
  });

  test('continue CTA links to another live case', async ({ page }) => {
    await page.goto(FLAGSHIP);
    const next = page.locator('[data-case-continue-next]');
    await expect(next).toBeVisible();
    const href = await next.getAttribute('href');
    expect(href).toMatch(/\/[a-z0-9-]+\//);
    await next.click();
    await expect(page).not.toHaveURL(/fetch-race-abort/);
    await expect(page.locator('.case-cover__title')).toBeVisible();
  });

  test('tone switcher changes document tone', async ({ page }) => {
    await page.goto(FLAGSHIP);
    const mid = page.locator('.case-tone__btn[data-tone="mid"]').first();
    if (await mid.count()) {
      await mid.click();
      await expect
        .poll(async () => page.evaluate(() => localStorage.getItem('casebook-tone')))
        .toBe('mid');
    }
  });

  test('scrolling to takeaway records progress', async ({ page }) => {
    await page.goto(FLAGSHIP);
    await waitForCaseyCompanion(page);
    await page.locator('.case-chapter[data-chapter="takeaway"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(2500);
    const state = await page.evaluate(() => window.CaseyCompanion?.getState());
    expect(state?.casesStarted).toContain('fetch-race-abort');
  });

  test('all sample live cases return 200', async ({ page }) => {
    const slugs = [
      'focus-visible-not-outline-none',
      'fetch-race-abort',
      'static-site-zero-backend',
      'reduced-motion-respect',
      'context-window-budget',
    ];
    for (const slug of slugs) {
      const res = await page.goto(`/${slug}/`);
      expect(res?.ok()).toBeTruthy();
      await expect(page.locator('#case-continue')).toBeVisible();
    }
  });

  test('progress bar element exists', async ({ page }) => {
    await page.goto(FLAGSHIP);
    await expect(page.locator('#casebook-progress')).toBeAttached();
  });
});

const CASES = join(__dirname, '../../src/cases');
const TWO_UP = readdirSync(CASES).filter((d) => {
  try { return readFileSync(join(CASES, d, 'index.njk'), 'utf8').includes('class="case-compare"'); } catch { return false; }
});

test('two-panel UI strips stack at 320 px instead of clipping the second panel', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'layout check, one engine is enough');
  expect(TWO_UP.length).toBeGreaterThan(10);
  await page.setViewportSize({ width: 320, height: 640 });
  const clipped: string[] = [];
  for (const slug of TWO_UP) {
    await page.goto(`/${slug}/`);
    const over = await page.locator('.case-ui-strip').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
    if (over) clipped.push(slug);
  }
  expect(clipped).toEqual([]);
});

for (const width of [375, 1440]) {
  test(`without JavaScript a case can be read and nothing dead is on show at ${width}px`, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width, height: 812 }, baseURL });
    const page = await ctx.newPage();
    await page.goto('/key-prop-identity/');
    await expect(page.locator('.case-chapter').first()).toHaveCSS('opacity', '1');
    // The groups are native popovers, so they open without a script. A phone lists them wrapped in the bar.
    await page.locator('.platform-header').getByRole('button', { name: 'Read' }).click();
    await expect(page.locator('.platform-header').getByRole('link', { name: /^Library/ })).toBeVisible();
    for (const dead of ['#hamburger', '#casey-dock', '.casey-coach__voice', '#casebook-prefs-btn', '#case-story-btn']) {
      await expect(page.locator(dead).first()).toBeHidden();
    }
    await ctx.close();
  });
}
