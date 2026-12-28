import { test, expect, type Page } from '@playwright/test';

const item = (number: number, title: string, repo = 'AnimeshPandey/frontendcasebook') => ({
  repository_url: `https://api.github.com/repos/${repo}`,
  html_url: `https://github.com/${repo}/pull/${number}`,
  number,
  title,
  pull_request: { merged_at: new Date(Date.UTC(2026, 11, 28) - number * 36e5).toISOString() },
});

async function stub(page: Page, reply: (url: URL) => { status?: number; items?: object[]; total?: number }) {
  await page.route('https://api.github.com/**', (route) => {
    const r = reply(new URL(route.request().url()));
    return route.fulfill({ status: r.status || 200, headers: { 'access-control-allow-origin': '*' }, json: { total_count: r.total ?? r.items?.length ?? 0, items: r.items || [] } });
  });
}

test('lists merged changes, shows titles as text, and fits a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  await stub(page, () => ({ items: [item(1, '<img src=x onerror=alert(1)>'), item(2, `${'a'.repeat(120)} ${'long words '.repeat(12)} 🎉 नमस्ते`)] }));
  await page.goto('/releases/');
  await expect(page.getByRole('link', { name: '<img src=x onerror=alert(1)>' })).toBeVisible();
  await expect(page.locator('[data-list] img')).toHaveCount(0);
  await expect(page.locator('[data-status]')).toHaveText('2 of 2 merged changes');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('loads older changes and narrows to one project', async ({ page }) => {
  await stub(page, (url) => {
    if (url.searchParams.get('q')!.includes('frontendcasebook/casebook-plugins') && !url.searchParams.get('q')!.includes('AnimeshPandey/scenes')) return { items: [item(9, 'Plugin change', 'frontendcasebook/casebook-plugins')] };
    return url.searchParams.get('page') === '1' ? { items: [item(1, 'Newest change')], total: 150 } : { items: [item(200, 'Older change')], total: 150 };
  });
  await page.goto('/releases/');
  await page.getByRole('button', { name: 'Show older' }).click();
  await expect(page.getByRole('link', { name: 'Older change' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Newest change' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show older' })).toBeHidden();
  await page.getByLabel('Project').selectOption('frontendcasebook/casebook-plugins');
  await expect(page.locator('[data-status]')).toHaveText('1 of 1 merged changes');
  await expect(page.getByRole('link', { name: 'Newest change' })).toHaveCount(0);
});

test('says when GitHub is limiting requests and recovers', async ({ page }) => {
  let limited = true;
  await stub(page, () => (limited ? { status: 403 } : { items: [item(1, 'Back again')] }));
  await page.goto('/releases/');
  await expect(page.locator('[data-status]')).toHaveText('GitHub is limiting requests from your network. Try again in a minute.');
  limited = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: 'Back again' })).toBeVisible();
});

test('is hidden from search engines and the site map', async ({ page, request }) => {
  await stub(page, () => ({ items: [] }));
  await page.goto('/releases/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('[data-status]')).toHaveText('Nothing has been merged here yet.');
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/releases/');
});
