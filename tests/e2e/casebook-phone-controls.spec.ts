import { test, expect } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

for (const width of [375, 320]) {
  test.describe(`phone ${width}px`, () => {
    test.use({ viewport: { width, height: width === 320 ? 640 : 812 }, isMobile: true, hasTouch: true });
    test.beforeEach(async ({ page }) => { await resetCasebookStorage(page); });

    test('the compact dock keeps voice and Explain differently tappable', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const dock = page.locator('#casey-dock');
      const explain = dock.locator('.casey-coach__explain');
      for (let i = 0; i < 40; i++) {
        const compact = await dock.evaluate((d) => d.classList.contains('casey-coach--compact'));
        if (compact && (await explain.isVisible())) break;
        await page.evaluate(() => window.scrollBy(0, 150));
        await page.waitForTimeout(150);
      }
      await expect(dock).toHaveClass(/casey-coach--compact/);
      await expect(explain).toBeVisible();

      const voice = dock.locator('.casey-coach__voice');
      await voice.tap();
      await expect(voice).toHaveAttribute('aria-pressed', 'true');
      await voice.tap();
      await expect(voice).toHaveAttribute('aria-pressed', 'false');

      await expect(dock).toHaveClass(/casey-coach--compact/);
      await explain.tap();
      await expect(dock).not.toHaveClass(/casey-coach--compact/);
      await expect(explain).toHaveClass(/casey-coach__explain--active/);
      await expect(dock.locator('.casey-coach__bubble')).toBeVisible();

      await expect.poll(async () => {
        const back = await page.locator('#casebook-back-top').boundingBox();
        const dockBox = await dock.boundingBox();
        return dockBox!.y - (back!.y + back!.height);
      }).toBeGreaterThanOrEqual(0);
    });

    test('the closed drawer is inert; Casey settings opened from it returns focus to the visible Casey button', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const nav = page.locator('#mobile-nav');
      await expect.poll(() => nav.evaluate((el) => (el as HTMLElement).inert)).toBe(true);
      await page.locator('#hamburger').tap();
      await expect(nav).toHaveClass(/open/);
      expect(await nav.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
      await nav.locator('[data-casey-open-settings]').tap();
      await expect(nav).not.toHaveClass(/open/);
      await page.keyboard.press('Escape');
      await expect(page.locator('#casebook-prefs-btn')).toBeFocused();
    });

    test('tapping Casey in the compact dock shows the hint again', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const dock = page.locator('#casey-dock');
      for (let i = 0; i < 8; i++) { await page.evaluate(() => window.scrollBy(0, 300)); await page.waitForTimeout(60); }
      await expect(dock).toHaveClass(/casey-coach--compact/);
      await dock.locator('.casey-coach__avatar-frame').tap();
      await expect(dock.locator('.casey-coach__bubble')).toBeVisible();
      for (let i = 0; i < 4; i++) { await page.evaluate(() => window.scrollBy(0, 300)); await page.waitForTimeout(60); }
      await expect(dock).toHaveClass(/casey-coach--compact/);
    });

    test('library filters: the sheet filters by topic and Clear resets', async ({ page }) => {
      await page.goto('/library/');
      const count = page.locator('#lib-result-count');
      const total = (await count.textContent())!.trim();
      await page.locator('#library-filter-toggle').tap();
      const sheet = page.locator('#library-filter-sheet');
      await expect(sheet).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(page.locator('#library-filter-toggle')).toBeFocused();
      await page.locator('#library-filter-toggle').tap();
      await expect(sheet).toBeVisible();
      expect(await sheet.locator('.chip-group').evaluate((g) => {
        const box = g.getBoundingClientRect();
        return [...g.children].filter((c) => c.getBoundingClientRect().bottom > box.bottom + 1).length;
      })).toBe(0);
      await sheet.locator('.chip[data-filter="category"]:not([data-value=""])').first().tap();
      await page.locator('#lib-sheet-apply').tap();
      await expect(sheet).toBeHidden();
      await expect(count).not.toHaveText(total);
      await expect(page.locator('#library-filter-badge')).toBeVisible();
      await page.locator('#library-filter-toggle').tap();
      await page.locator('#lib-sheet-clear').tap();
      await expect(sheet).toBeHidden();
      await expect(count).toHaveText(total);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  });
}
