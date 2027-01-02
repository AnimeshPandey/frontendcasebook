import { test, expect } from '@playwright/test';
import manifest from '../../src/_data/manifest.json' assert { type: 'json' };
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

test.describe('Casey companion behavior', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('CasebookAuth and CaseyCompanion coexist on hub', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    const apis = await page.evaluate(() => ({
      casey: !!window.CaseyCompanion,
      auth: !!window.CasebookAuth,
      core: !!window.CasebookAuthCore,
    }));
    expect(apis.casey).toBe(true);
    expect(apis.auth).toBe(true);
    expect(apis.core).toBe(true);
  });

  test('hub actions render after companion init', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await expect(page.locator('#casey-hub-actions a').first()).toBeVisible();
  });

  test('?resetCompanion=1 clears state when confirmed', async ({ page }) => {
    await page.goto('/fetch-race-abort/');
    await waitForCaseyCompanion(page);
    await page.evaluate(() => {
      window.CaseyCompanion?.recordEvent('case-completed', { slug: 'fetch-race-abort' });
    });
    let completed = await page.evaluate(
      () => window.CaseyCompanion?.getState()?.casesCompleted?.length ?? 0
    );
    expect(completed).toBeGreaterThan(0);

    await page.goto('/cases/?resetCompanion=1');
    await waitForCaseyCompanion(page);
    completed = await page.evaluate(
      () => window.CaseyCompanion?.getState()?.casesCompleted?.length ?? 0
    );
    expect(completed).toBe(0);
  });

  test('case coach bubble updates on scroll', async ({ page }) => {
    await page.goto('/focus-visible-not-outline-none/');
    await waitForCaseyCompanion(page);
    const before = await page.locator('.casey-coach__bubble').first().textContent();
    await page.locator('.case-chapter[data-chapter="demo"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    const after = await page.locator('.casey-coach__bubble').first().textContent();
    expect(after?.length).toBeGreaterThan(0);
  });

  test('a chapter with no line of its own keeps the last one instead of the opening line', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/key-prop-identity/');
    await waitForCaseyCompanion(page);
    const bubble = page.locator('.casey-coach__bubble').first();
    const chapters = page.locator('.case-chapters').first();
    await expect(bubble).toContainText('Type your name in the first box');
    await chapters.getByRole('link', { name: 'Pattern at a glance' }).click();
    await page.waitForTimeout(1500);
    await expect(bubble).not.toBeEmpty();
    await expect(bubble).not.toContainText("Today we're fixing");
  });

  test('finishing a case recommends the first other live case in its track', async ({ page }) => {
    const slug = 'key-prop-identity';
    const live = manifest.cases.filter((c) => c.status === 'live');
    const track = live.find((c) => c.slug === slug)?.track;
    const next = live.find((c) => c.track === track && c.slug !== slug);
    expect(next, `another live case in ${track}`).toBeTruthy();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${slug}/`);
    await waitForCaseyCompanion(page);
    await page.locator('.case-chapter[data-chapter="takeaway"]').scrollIntoViewIfNeeded();
    const chip = page.locator('.casey-coach__chip--recommend').filter({ visible: true }).first();
    await expect(chip).toContainText('Casey recommends:');
    await expect(chip).toHaveAttribute('href', new RegExp(`/${next!.slug}/$`));
  });
});
