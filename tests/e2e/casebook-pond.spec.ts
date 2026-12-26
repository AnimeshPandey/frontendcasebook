import { test, expect } from '@playwright/test';

test('the koi pond loads only when you scroll to it, draws, and can be paused', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/pond/')) asked.push(r.url()); });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);
  await page.locator('#koi').scrollIntoViewIfNeeded();
  const button = page.locator('#koi-pause');
  await expect(button).toHaveText('Pause');
  await expect.poll(() => page.locator('#koi').evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(300);
  await button.click();
  await expect(button).toHaveText('Play');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('with reduced motion the pond starts still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#koi').scrollIntoViewIfNeeded();
  await expect(page.locator('#koi-pause')).toHaveText('Play');
});
