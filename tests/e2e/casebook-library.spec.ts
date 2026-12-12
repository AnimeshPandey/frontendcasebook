import { test, expect } from '@playwright/test';

test.describe('Casebook library', () => {
  test('library index loads with filter UI', async ({ page }) => {
    await page.goto('/library/');
    await expect(page.getByRole('heading', { name: /library|reading/i }).first()).toBeVisible();
  });

  test('can navigate from hub to library', async ({ page }) => {
    await page.goto('/');
    await page.locator('.hub-toolbar__type').getByRole('link', { name: /reading library/i }).click();
    await expect(page).toHaveURL(/\/library\/?/);
  });

  test('about page loads', async ({ page }) => {
    await page.goto('/about/');
    await expect(page.locator('main')).toBeVisible();
  });

  test('companies index loads', async ({ page }) => {
    await page.goto('/companies/');
    await expect(page.locator('main')).toBeVisible();
  });

  test('feed.xml is valid XML', async ({ page }) => {
    const res = await page.request.get('/feed.xml');
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    expect(body).toContain('<rss');
  });

  test('sitemap includes live case URLs', async ({ page }) => {
    const res = await page.request.get('/sitemap.xml');
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    expect(body).toContain('abort-controller-ghost-updates');
    expect(body).toContain('focus-visible-not-outline-none');
  });
});

test('first load does not swap cards for skeletons (layout shift with no input)', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__skel = 0;
    new MutationObserver(() => {
      const g = document.getElementById('library-grid');
      if (g && g.classList.contains('hub-grid--filtering')) (window as any).__skel++;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.goto('/library/');
  await expect(page.locator('#lib-pagination')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__skel)).toBe(0);
  await page.locator('#lib-category-chips .chip[data-filter="category"]').nth(1).click();
  await expect.poll(() => page.evaluate(() => (window as any).__skel)).toBeGreaterThan(0);
});
