import { test, expect } from '@playwright/test';

const seed = (slugs: string[]) => `localStorage.setItem('casebook-companion-v1', JSON.stringify({ casesCompleted: ${JSON.stringify(slugs)} }))`;

test('a track page marks the cases read on this device and links the next one', async ({ page }) => {
  await page.goto('/tracks/accessibility/');
  await expect(page.locator('[data-path-progress]')).toBeHidden();
  const rows = page.locator('[data-path] [data-slug]');
  const [first, second] = await rows.evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('data-slug')));
  await page.evaluate(seed([first!]));
  await page.reload();
  await expect(page.locator('[data-path-progress]')).toHaveText(new RegExp(`^You have read 1 of ${await rows.count()} on this device\\. Next: `));
  await expect(page.locator('[data-path-progress] a')).toHaveAttribute('href', `/${second}/`);
  await expect(rows.first().locator('[data-done]')).toBeVisible();
  await expect(rows.nth(1).locator('[data-done]')).toBeHidden();
});

test('the paths page counts what was read in each track', async ({ page }) => {
  await page.goto('/tracks/');
  const slugs = (await page.locator('[data-track-slugs]').first().getAttribute('data-track-slugs'))!.trim().split(' ');
  await page.evaluate(seed(slugs));
  await page.reload();
  await expect(page.locator('[data-track-slugs]').first()).toHaveText(`All ${slugs.length} read`);
  await expect(page.locator('[data-track-slugs]').nth(1)).toBeHidden();
});

test('the hub points its path link at the picked track', async ({ page }) => {
  await page.goto('/cases/');
  const link = page.locator('#hub-track-path');
  await expect(link).toHaveAttribute('href', '/tracks/');
  await page.selectOption('#track-filter', 'react');
  await expect(link).toHaveAttribute('href', '/tracks/react/');
  await expect(link).toHaveText('Read this track in order');
});
