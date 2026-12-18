import { test, expect } from '@playwright/test';

test('a theme saved under its old name opens under the new one', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'slate'));
  await page.goto('/cases/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'blueprint');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('blueprint');
});

test('Auto follows the system until a theme is picked, and the pick sticks', async ({ page, isMobile }) => {
  const html = page.locator('html');
  const menu = page.locator('.theme-menu:not([hidden])');
  const open = async () => {
    if (isMobile) { await page.click('#hamburger'); await page.click('#theme-pick-btn-mobile-cb'); }
    else await page.click('#theme-pick-btn-header');
  };
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/cases/');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await open();
  await expect(menu.locator('[data-t="auto"]')).toHaveAttribute('aria-selected', 'true');
  await menu.locator('[data-t="thermal"]').click();
  await expect(html).toHaveAttribute('data-theme', 'thermal');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'thermal');
  await open();
  await menu.locator('[data-t="auto"]').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
});

test('the theme menu works from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones reach the theme through the menu drawer');
  const btn = page.locator('#theme-pick-btn-header');
  await page.goto('/cases/');
  await btn.press('Enter');
  await expect(page.locator('#theme-menu-header [data-t="auto"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(btn).toBeFocused();
  await expect(btn).toHaveAttribute('aria-label', 'Theme: Dark. Change');
});
