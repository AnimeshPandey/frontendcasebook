import { test, expect } from '@playwright/test';

test.describe('drills list', () => {
  test('filters by level and time, and says how many are shown', async ({ page }) => {
    await page.goto('/drills/');
    const rows = page.locator('.entry[data-level]');
    const total = await rows.count();
    await page.locator('[data-drill-filter] [name=level]').selectOption('staff');
    await page.locator('[data-drill-filter] [name=time]').selectOption('20');
    const visible = page.locator('.entry[data-level]:visible');
    for (const row of await visible.all()) {
      await expect(row).toHaveAttribute('data-level', 'staff');
      expect(Number(await row.getAttribute('data-minutes'))).toBeLessThanOrEqual(20);
    }
    await expect(page.locator('[data-drill-count]')).toContainText(`${await visible.count()} of ${total} drills shown`);
    await expect(page).toHaveURL(/level=staff&time=20/);
    // A topic with nothing left to show goes, with its chip.
    for (const group of await page.locator('[data-drill-group]:visible').all()) {
      expect(await group.locator('.entry:visible').count()).toBeGreaterThan(0);
    }
  });

  test('a solved drill is marked and can be hidden', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('casebook-drills-v1', '{"debounce-with-cancel":"2026-12-29"}'));
    await page.goto('/drills/');
    const row = page.locator('.entry', { has: page.locator('a[href$="/drills/debounce-with-cancel/"]') });
    await expect(row.locator('.entry__facts')).toContainText('solved');
    await page.getByRole('checkbox', { name: 'Hide solved' }).check();
    await expect(row).toBeHidden();
    await expect(page.locator('[data-drill-count]')).toContainText('1 solved in this browser');
  });

  test('the address restores the filters', async ({ page }) => {
    await page.goto('/drills/?level=junior&unsolved=1');
    await expect(page.locator('[data-drill-filter] [name=level]')).toHaveValue('junior');
    await expect(page.getByRole('checkbox', { name: 'Hide solved' })).toBeChecked();
    await expect(page.locator('.entry[data-level="mid"]').first()).toBeHidden();
  });
});
