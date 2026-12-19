import { test, expect } from '@playwright/test';

test('See this page as filters every page in the tab until you go back', async ({ page }) => {
  await page.goto('/accessibility/');
  const html = page.locator('html');
  const notice = page.locator('#see-notice');
  await expect(notice).toBeHidden();
  await page.getByLabel('See this page as').selectOption('deuteranopia');
  await expect(html).toHaveAttribute('data-see', 'deuteranopia');
  expect(await html.evaluate((el) => getComputedStyle(el).filter)).toContain('see-deuteranopia');
  await expect(notice).toContainText('deuteranopia (green-blind)');

  await page.goto('/glossary/');
  await expect(html).toHaveAttribute('data-see', 'deuteranopia');
  await expect(page.getByLabel('See this page as')).toHaveValue('deuteranopia');

  await notice.getByRole('button', { name: 'Back to typical colours' }).click();
  await expect(html).not.toHaveAttribute('data-see', /./);
  expect(await html.evaluate((el) => getComputedStyle(el).filter)).toBe('none');
  await expect(notice).toBeHidden();
  await expect(page.locator('#main')).toBeFocused();
  await page.reload();
  await expect(html).not.toHaveAttribute('data-see', /./);
});
