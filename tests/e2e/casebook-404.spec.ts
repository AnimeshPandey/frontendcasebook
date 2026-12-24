import { test, expect } from '@playwright/test';

const seed = (slug: string) => `localStorage.setItem('casebook-companion-v1', JSON.stringify({ lastSlug: ${JSON.stringify(slug)} }))`;

test.describe('the 404 page', () => {
  test('links back to the last case read, with Casey', async ({ page }) => {
    await page.addInitScript(seed('key-prop-identity'));
    await page.goto('/no-such-page/');
    const back = page.locator('[data-last-case]');
    await expect(back).toBeVisible();
    await expect(back.getByRole('link')).toHaveAttribute('href', '/key-prop-identity/');
    await expect(back.getByRole('link')).toHaveText(/\w/);
    await expect(back.locator('img')).toHaveAttribute('src', /casey\/junior\/curious\.webp$/);
  });

  test('says nothing about a case that is not live, or with no reading yet', async ({ page }) => {
    await page.addInitScript(seed('not-a-real-case'));
    await page.goto('/no-such-page/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-last-case]')).toBeHidden();
  });
});
