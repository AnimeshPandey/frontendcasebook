import { test, expect, type Page } from '@playwright/test';
import liveSlugs from '../fixtures/live-slugs.json' assert { type: 'json' };

const HUB_PAGES = ['/', '/library/', '/companies/', '/companies/1password/', '/interview/', '/about/', '/account/', '/links/', '/whats-new/', '/writing/'];

async function phoneProblems(page: Page) {
  // isMobile widens the layout viewport to fit overflow, so compare with the configured width.
  return page.evaluate((screenW) => {
    const shown = (el: Element) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    };
    const out: string[] = [];
    const docW = document.documentElement.scrollWidth;
    if (docW > screenW) out.push(`page is ${docW}px wide on a ${screenW}px screen`);
    for (const el of document.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=radio],[type=range]),select,textarea')) {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (shown(el) && fs < 16) out.push(`${el.tagName.toLowerCase()}#${el.id} is ${fs}px (iOS zooms under 16px)`);
    }
    for (const el of document.querySelectorAll('body *')) {
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (text && fs < 11 && shown(el)) out.push(`${el.tagName.toLowerCase()}.${el.className} text is ${fs}px`);
    }
    return out.slice(0, 10);
  }, page.viewportSize()!.width);
}

test.describe('Phone layout at 320px', () => {
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

  for (const path of [...HUB_PAGES, ...liveSlugs.map((s: string) => `/${s}/`)]) {
    test(`${path} fits, no input zoom, no text under 11px`, async ({ page }) => {
      await page.goto(path);
      expect(await phoneProblems(page)).toEqual([]);
    });
  }
});

test('the team session for the fetch race case prints on one A4 sheet', async ({ page, browserName }) => {
  await page.goto('/fetch-race-abort/session/');
  await expect(page.locator('.session__question')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Answers' })).toBeVisible();
  await page.goto('/fetch-race-abort/');
  await expect(page.getByRole('link', { name: '30-minute session' })).toHaveAttribute('href', '/fetch-race-abort/session/');
  test.skip(browserName !== 'chromium', 'only Chromium makes PDFs');
  await page.goto('/fetch-race-abort/session/');
  const pdf = await page.pdf({ format: 'A4' });
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)).toHaveLength(1);
});
