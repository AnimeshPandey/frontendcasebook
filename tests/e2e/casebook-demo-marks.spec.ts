import { test, expect } from '@playwright/test';

test('a status colour in a demo also shows a mark, without changing the text', async ({ page }) => {
  await page.goto('/observability-rum-dashboard/');
  const demo = page.locator('.case-demo');
  await demo.getByRole('button', { name: 'p75 by page and device' }).click();
  await demo.getByRole('button', { name: 'Open the RUM dashboard' }).click();
  const slow = demo.locator('td', { hasText: '5.8 s' });
  await expect(slow).toHaveAttribute('data-mark', 'bad');
  await expect(slow).toHaveText('5.8 s');
  expect(await slow.evaluate((el) => getComputedStyle(el, '::before').content)).toContain('✗');
  await expect(demo.locator('td[data-mark="ok"]').first()).toBeVisible();
  await expect(demo.locator('td', { hasText: '2.8 s' })).not.toHaveAttribute('data-mark', /./);
  const verdict = demo.locator('strong.dk-bad').first();
  expect(await verdict.evaluate((el) => getComputedStyle(el, '::before').content)).toContain('✗');
});
