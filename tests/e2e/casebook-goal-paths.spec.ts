import { test, expect } from '@playwright/test';
import { resetCasebookStorage } from './helpers';

test.describe('Reading paths for a goal', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('the tracks page lists the four paths and each one opens', async ({ page }) => {
    await page.goto('/tracks/');
    const links = page.locator('#goals + ul a');
    await expect(links).toHaveCount(4);
    for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')!))) {
      const response = await page.goto(href);
      expect(response!.status()).toBe(200);
      expect(await page.locator('[data-path] h3 a').count()).toBeGreaterThan(5);
    }
  });

  test('a case already read is marked on a path', async ({ page }) => {
    await page.goto('/tracks/interview/');
    await expect(page.locator('[data-slug="fetch-race-abort"] [data-done]')).toBeHidden();
    await page.evaluate(() => localStorage.setItem('casebook-companion-v1', JSON.stringify({ casesCompleted: ['fetch-race-abort'] })));
    await page.reload();
    await expect(page.locator('[data-slug="fetch-race-abort"] [data-done]')).toBeVisible();
    await expect(page.locator('[data-slug="key-prop-identity"] [data-done]')).toBeHidden();
  });
});
