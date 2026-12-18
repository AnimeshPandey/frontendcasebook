import { test, expect } from '@playwright/test';
import { resetCasebookStorageForOnboarding, waitForCaseyCompanion } from './helpers';

test.describe('Casey hub tour', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorageForOnboarding(page);
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
  });

  test('does not open on its own, even on a first visit', async ({ page }) => {
    await page.waitForTimeout(900);
    await expect(page.locator('.casey-onboarding__overlay')).toHaveCount(0);
    await expect(page.locator('[data-casey-tour]')).toBeVisible();
  });

  test('opens from the hub button, focuses the card, and Tab stays off the page behind', async ({ page }) => {
    await page.click('[data-casey-tour]');
    const card = page.locator('.casey-onboarding__card');
    await expect(card).toBeVisible();
    await expect(card).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('.casey-onboarding__skip')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.casey-onboarding__next')).toBeFocused();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement!.closest('dialog'))).toBe(true);
    }
  });

  test('advancing through all steps ends with "Start exploring" and closes', async ({ page }) => {
    await page.click('[data-casey-tour]');
    let guard = 0;
    while ((await page.locator('.casey-onboarding__next').innerText()) !== 'Start exploring' && guard < 10) {
      await page.click('.casey-onboarding__next');
      guard++;
    }
    await page.click('.casey-onboarding__next');
    await expect(page.locator('.casey-onboarding__overlay')).toHaveCount(0);
    await expect(page.locator('[data-casey-tour]')).toBeFocused();
  });

  test('Escape closes it and the button can reopen it', async ({ page }) => {
    await page.click('[data-casey-tour]');
    await page.keyboard.press('Escape');
    await expect(page.locator('.casey-onboarding__overlay')).toHaveCount(0);
    await page.click('[data-casey-tour]');
    await expect(page.locator('.casey-onboarding__overlay')).toBeVisible();
  });
});
