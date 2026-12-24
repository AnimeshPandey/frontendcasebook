import { test, expect } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

test.describe('the D key', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
    await page.addInitScript(() => { if (!sessionStorage.getItem('__theme')) { sessionStorage.setItem('__theme', '1'); localStorage.setItem('theme', 'light'); } });
  });

  test('switches between dark and light, and says so', async ({ page }) => {
    await page.goto('/cases/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.keyboard.press('d');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#shortcut-announce')).toHaveText('Theme changed to Dark');
    await page.keyboard.press('D');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
  });

  test('types a d into a text field instead', async ({ page }) => {
    await page.goto('/cases/');
    await page.evaluate(() => document.querySelector('main')!.prepend(Object.assign(document.createElement('input'), { id: 'typing', ariaLabel: 'Typing' })));
    await page.locator('#typing').press('d');
    await expect(page.locator('#typing')).toHaveValue('d');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('can be turned off in Casey settings', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await page.locator('#casebook-prefs-btn').click();
    const sw = page.locator('#casebook-prefs-menu [data-casebook-pref="keys"]');
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await page.reload();
    await page.keyboard.press('d');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});
