import { test, expect } from '@playwright/test';

test.describe('Casebook library', () => {
  test('library index loads with filter UI', async ({ page }) => {
    await page.goto('/library/');
    await expect(page.getByRole('heading', { name: /library|reading/i }).first()).toBeVisible();
  });

  test('can navigate from hub to library', async ({ page }) => {
    await page.goto('/cases/');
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

test('filters and paging show only the matching cards', async ({ page }) => {
  const cards = page.locator('.library-grid__item:visible');
  const indexes = () => cards.evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.idx)));
  const range = (from: number) => Array.from({ length: 50 }, (_, i) => from + i);

  await page.goto('/library/');
  await expect(page.locator('#lib-pagination')).toBeVisible();
  expect(await indexes()).toEqual(range(0));
  await page.locator('#lib-next').click();
  expect(await indexes()).toEqual(range(50));

  await page.goto('/library/?year=2017');
  await expect(page.locator('#lib-pagination')).toBeVisible();
  await expect(cards).toHaveCount(50);
  expect(await cards.evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLElement).dataset.year))])).toEqual(['2017']);

  await page.goto('/library/?company=financial-times');
  await expect(page.locator('#lib-result-count')).toHaveText('16');
  await expect(cards).toHaveCount(16);
});

for (const path of ['/library/', '/book/quiz/']) {
  test(`${path} shows nothing marked hidden`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    expect(await page.evaluate(() => [...document.querySelectorAll('[hidden]')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.className))).toEqual([]);
  });
}

test('a filter value from the address is shown as text', async ({ page }) => {
  const value = '"><img src=x onerror="window.__ran=1">';
  await page.goto('/library/?category=' + encodeURIComponent(value));
  const pill = page.locator('.hub-filter-pill');
  await expect(pill).toContainText(value);
  await expect(pill.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__ran)).toBeUndefined();
  await pill.getByRole('button').click();
  await expect(pill).toHaveCount(0);
});
