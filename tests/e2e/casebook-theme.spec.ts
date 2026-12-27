import { test, expect } from '@playwright/test';

test('a theme saved under its old name opens under the new one', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'slate'));
  await page.goto('/cases/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'blueprint');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('blueprint');
});

test('Auto follows the system until a theme is picked, and the pick sticks', async ({ page, isMobile }) => {
  const html = page.locator('html');
  // A phone picks from the menu drawer's list, a desktop from the preferences panel.
  const open = async () => {
    if (isMobile) { await page.click('#hamburger'); await page.click('#theme-pick-btn-mobile-cb'); }
    else await page.click('#casebook-prefs-btn');
  };
  const pick = (theme: string) => isMobile
    ? page.locator(`.theme-menu:not([hidden]) [data-t="${theme}"]`).click()
    : page.locator('#casebook-prefs-menu .prefs-theme__choice', { has: page.locator(`input[value="${theme}"]`) }).click();
  const chosen = (theme: string) => isMobile
    ? expect(page.locator(`.theme-menu:not([hidden]) [data-t="${theme}"]`)).toHaveAttribute('aria-selected', 'true')
    : expect(page.locator(`#casebook-prefs-menu input[value="${theme}"]`)).toBeChecked();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/cases/');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await open();
  await chosen('auto');
  await pick('thermal');
  await expect(html).toHaveAttribute('data-theme', 'thermal');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'thermal');
  await open();
  await pick('auto');
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
});

test('the theme choices work from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones reach the theme through the menu drawer');
  const btn = page.locator('#casebook-prefs-btn');
  await page.goto('/cases/');
  await btn.press('Enter');
  const auto = page.locator('#casebook-prefs-menu input[value="auto"]');
  await expect(auto).toBeChecked();
  await auto.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Escape');
  await expect(btn).toBeFocused();
  await expect(page.locator('#casebook-prefs-menu')).toBeHidden();
});
