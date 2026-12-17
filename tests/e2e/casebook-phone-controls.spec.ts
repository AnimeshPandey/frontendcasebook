import { test, expect } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

for (const width of [375, 320]) {
  test.describe(`phone ${width}px`, () => {
    test.use({ viewport: { width, height: width === 320 ? 640 : 812 }, isMobile: true, hasTouch: true });
    test.beforeEach(async ({ page }) => { await resetCasebookStorage(page); });

    test('the dock keeps its height, plays and pauses, and opens upwards with the rest', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const dock = page.locator('#casey-dock');
      const toggle = dock.getByRole('button', { name: "Casey's notes and chapters" });
      const voice = dock.locator('.casey-coach__voice');
      const height = (await dock.boundingBox())!.height;
      expect(height).toBeLessThanOrEqual(90);

      await voice.tap();
      await expect(voice).toHaveAccessibleName('Pause');
      await voice.tap();
      await expect(voice).toHaveAccessibleName('Resume');
      expect((await dock.boundingBox())!.height).toBe(height);

      await expect(dock.locator('.case-chapters')).toBeHidden();
      await toggle.tap();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(dock.locator('.case-chapters')).toBeVisible();
      const explain = dock.locator('.casey-coach__explain');
      await explain.tap();
      await expect(explain).toHaveText(/Explain differently · \w+ level/);
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');

      await page.keyboard.press('Escape');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toBeFocused();
      await expect(dock.locator('.case-chapters')).toBeHidden();
    });

    test('a chapter in the dock jumps there, clear of the bar, and closes the dock', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const dock = page.locator('#casey-dock');
      const toggle = dock.locator('.casey-coach__toggle');
      await toggle.tap();
      await dock.getByRole('link', { name: 'Try it: index key vs stable key' }).tap();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      const heading = page.getByRole('heading', { name: 'Try it: index key vs stable key' });
      await expect(dock.locator('.casey-coach__pos')).toHaveText('Chapter 6 of 9');
      const bar = (await page.locator('.platform-header').boundingBox())!;
      await expect.poll(async () => (await heading.boundingBox())!.y - bar.height).toBeGreaterThanOrEqual(0);
    });

    test('the dock leaves while you type and comes back after', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const dock = page.locator('#casey-dock');
      const field = page.locator('.case-demo input:not([type="checkbox"])').first();
      await field.tap();
      await expect(dock).toBeHidden();
      await field.evaluate((el) => (el as HTMLElement).blur());
      await expect(dock).toBeVisible();
    });

    test('Casey settings opened from the dock gives focus back to the dock', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const toggle = page.locator('#casey-dock .casey-coach__toggle');
      await toggle.tap();
      await page.locator('#casey-dock [data-casey-open-settings]').tap();
      await expect(page.locator('#casebook-prefs-menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#casebook-prefs-menu')).toBeHidden();
      await expect(toggle).toBeFocused();
    });

    test('the closed drawer is inert; Casey settings opened from it returns focus to the menu button', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const nav = page.locator('#mobile-nav');
      await expect.poll(() => nav.evaluate((el) => (el as HTMLElement).inert)).toBe(true);
      await page.locator('#hamburger').tap();
      await expect(nav).toHaveClass(/open/);
      expect(await nav.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
      await nav.locator('[data-casey-open-settings]').tap();
      await expect(nav).not.toHaveClass(/open/);
      await expect(page.locator('#casebook-prefs-menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#hamburger')).toBeFocused();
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
