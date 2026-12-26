import { test, expect } from '@playwright/test';

test('the installed app has shortcuts that open real pages and takes a shared error', async ({ page, request }) => {
  const manifest = await (await request.get('/brand/casebook.webmanifest')).json();
  expect(manifest.display).toBe('minimal-ui');
  expect(manifest.shortcuts.map((s: { url: string }) => s.url)).toEqual(['/review/', '/tools/spot/', '/search/']);
  for (const s of manifest.shortcuts) expect((await request.get(s.url)).status(), s.url).toBe(200);

  const { action, params } = manifest.share_target;
  const shared = "Uncaught ReferenceError: Cannot access 'count' before initialization";
  await page.goto(`${action}?${params.text}=${encodeURIComponent(shared)}`);
  await expect(page.locator('[data-paste]')).toHaveValue(shared);
  await expect(page.locator('[data-status]')).toHaveText('1 match.');
  expect(page.url()).not.toContain('ReferenceError');
});

test('the review page says how to install it', async ({ page }) => {
  await page.goto('/review/');
  await expect(page.locator('.install-note')).toContainText('Add to Home Screen');
});
