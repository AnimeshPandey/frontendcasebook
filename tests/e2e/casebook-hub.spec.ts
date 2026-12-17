import { test, expect } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

test.describe('Casebook hub', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('hub loads with grid and Casey panel', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /frontend casebook/i })).toBeVisible();
    await expect(page.locator('[data-casey-hub]')).toBeVisible();
    await expect(page.locator('#hub-grid')).toBeVisible();
    await expect(page.locator('#track-filter')).toBeVisible();
  });

  test('harder cases are marked "Advanced", with no lock', async ({ page }) => {
    await page.goto('/');
    const badges = page.locator('.case-card__badge--advanced');
    await expect(badges.first()).toHaveText('Advanced');
    expect(await badges.count()).toBeGreaterThan(50);
    await expect(page.locator('#hub-grid')).not.toContainText('🔒');
  });

  test('progress strip stays hidden until a case is started', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-casebook-hub-progress]')).toBeHidden();
  });

  test('progress strip shows live total', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('casebook-companion-v1', JSON.stringify({ lastSlug: 'key-prop-identity' }));
    });
    await page.goto('/');
    await expect(page.locator('[data-casebook-hub-progress]')).toBeVisible();
    await expect(page.locator('[data-casebook-progress-meta]')).toContainText(/live cases/i);
  });

  test('Casey companion API is available', async ({ page }) => {
    await page.goto('/');
    await waitForCaseyCompanion(page);
    const state = await page.evaluate(() => window.CaseyCompanion?.getState());
    expect(state).toBeTruthy();
    expect(state.v).toBe(1);
  });

  test('clicking Casey avatar does not break greeting', async ({ page }) => {
    await page.goto('/');
    await waitForCaseyCompanion(page);
    const greeting = page.locator('#casey-hub-greeting');
    await expect(greeting).not.toBeEmpty();
    await page.locator('[data-casey-hub-play]').click();
    await expect(greeting).not.toBeEmpty();
  });

  test('track filter hides empty state when all tracks selected', async ({ page }) => {
    await page.goto('/');
    await page.selectOption('#track-filter', '');
    await expect(page.locator('#hub-grid-empty')).toBeHidden();
    const visibleCards = page.locator('#hub-grid > li:not([hidden])');
    await expect(visibleCards.first()).toBeVisible();
  });

  test('tracks with no live cases are disabled until upcoming cases are shown', async ({ page }) => {
    await page.goto('/');
    const zero = page.locator('#track-filter option', { hasText: /\(0\)\s*$/ }).first();
    test.skip(!(await zero.count()), 'No zero-count track in current manifest');
    await expect(zero).toBeDisabled();
    await page.locator('#hub-show-upcoming').click();
    await expect(zero).toBeEnabled();
  });

  test('clear filter button appears when track selected', async ({ page }) => {
    await page.goto('/');
    const firstTrack = await page.locator('#track-filter option').nth(1).getAttribute('value');
    if (!firstTrack) return;
    await page.selectOption('#track-filter', firstTrack);
    await expect(page.locator('#hub-clear-filter')).toBeVisible();
    await page.click('#hub-clear-filter');
    await expect(page.locator('#track-filter')).toHaveValue('');
  });

  test('header nav includes Cases, About, Sign in', async ({ page }) => {
    await page.goto('/');
    const header = page.locator('header.platform-header, .platform-header').first();
    await expect(header.getByRole('link', { name: 'Cases' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'About' })).toBeVisible();
    await expect(header.getByRole('link', { name: /sign in|account/i })).toBeVisible();
  });
});

test('shared controls are styled on pages that do not load the hub styles', async ({ page }) => {
  await page.goto('/book/cards/');
  await expect(page.locator('#cards-part')).toHaveCSS('appearance', 'none');
  await page.goto('/key-prop-identity/');
  await expect(page.locator('#case-story-btn')).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
});

test('badges on case cards pass contrast', async ({ page }) => {
  await page.goto('/');
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const bad = await page.evaluate(async () => {
    const r = await (window as any).axe.run('#hub-grid li:nth-child(-n+30) .case-card__meta', { runOnly: ['color-contrast'] });
    return r.violations.flatMap((v: any) => v.nodes.map((n: any) => n.html));
  });
  expect(bad).toEqual([]);
});
