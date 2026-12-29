import { test, expect } from '@playwright/test';

// The case's claim, run for real: a blob worker on the page reaches this site, the framed one does not.
test('the worker case demo reaches the site from the page and nothing from the frame', async ({ page }) => {
  await page.goto('/the-worker-that-still-had-your-cookies/');
  const run = page.locator('[data-flag="run"]');
  const out = page.locator('.case-demo__viewport [data-out]');

  await run.click();
  await expect(out).toContainText('A request to this page: sent, status 200');
  await expect(out).toContainText('read: "a note only this site should read"');

  await page.locator('[data-demo-state="fixed"]').first().click();
  await run.click();
  await expect(out).toContainText('Its origin: none of its own');
  await expect(out).toContainText('A request to this page: blocked (TypeError)');
  await expect(out).toContainText('The note this site stored: blocked (SecurityError)');
  await expect(page.locator('iframe[srcdoc]')).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name))).not.toContain('casebook-worker-demo');
});
