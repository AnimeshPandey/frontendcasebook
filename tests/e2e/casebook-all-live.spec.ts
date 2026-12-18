import { test, expect } from '@playwright/test';
import liveSlugs from '../fixtures/live-slugs.json' assert { type: 'json' };

test.describe('All live cases smoke', () => {
  for (const slug of liveSlugs) {
    test(`GET /${slug}/ returns 200 with continue CTA`, async ({ page }) => {
      const res = await page.goto(`/${slug}/`);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('#case-continue')).toBeVisible();
      await expect(page.locator('.casey-coach').first()).toBeVisible();
      await expect(page.locator('script#casey-data')).toBeAttached();
    });

    test(`/${slug}/ demo fits its frame at 320 px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`/${slug}/`);
      const clipped = () => page.locator('.case-demo__viewport').first().evaluate((v) => {
        const right = v.getBoundingClientRect().right;
        const scrolls = (e: Element) => { for (let p = e.parentElement; p && p !== v; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
        return [...v.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > right + 1 && !scrolls(e)).map((e) => `${e.tagName} ${(e.textContent || '').trim().slice(0, 40)}`);
      });
      await expect(page.locator('.case-demo__interactive')).toBeVisible();
      expect(await clipped()).toEqual([]);
      expect(await page.locator('.case-demo').evaluate((d) => d.getBoundingClientRect().top)).toBeLessThan(400);
    });
  }
});
