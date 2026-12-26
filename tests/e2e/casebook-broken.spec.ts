import { test, expect } from '@playwright/test';

test('all thirty broken pages have a fault, fit a narrow phone and can be solved', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 280, height: 653 });
  await page.goto('/broken/');
  await expect(page.locator('template[data-puzzle]')).toHaveCount(30);
  for (let n = 1; n <= 30; n += 1) {
    await page.goto(`/broken/?n=${n}`);
    const bug = page.locator('[data-stage] [data-bug]').first();
    await expect(bug, `page ${n}`).toBeVisible();
    const box = await bug.boundingBox();
    expect(Math.min(box!.width, box!.height), `page ${n} target`).toBeGreaterThanOrEqual(24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `page ${n} width`).toBeLessThanOrEqual(280);
    await bug.click({ timeout: 5000 });
    await expect(page.locator('[data-status]'), `page ${n}`).toContainText('Found it');
    await expect(page.locator('[data-reveal] a')).toHaveAttribute('href', /^\/[a-z0-9-]+\/$/);
  }
});

test('three misses give the answer away, and the keyboard can play', async ({ page }) => {
  await page.goto('/broken/?n=2');
  for (let i = 0; i < 3; i += 1) await page.locator('[data-stage] [data-p]').nth(i).press('Enter');
  await expect(page.locator('[data-status]')).toContainText('highlighted');
  await expect(page.locator('[data-reveal]')).toBeVisible();
  await expect(page.locator('[data-yesterday]')).toContainText('Yesterday');
});
