import { test, expect, type Page } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

function caseyPanel(page: Page) {
  return page.locator('#casebook-prefs-menu');
}

test.describe('Casey settings panel', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('panel tier switch updates hub avatar and label', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);

    await page.locator('#casebook-prefs-btn').click();
    const panel = caseyPanel(page);
    await expect(panel).toBeVisible();

    await panel.locator('[data-casey-panel-tier="staff"]').click();

    await expect(page.locator('[data-casey-hub-tier-label]')).toContainText(/Staff/i);
    await expect(page.locator('[data-casey-hub-avatar]')).toHaveAttribute('src', /\/staff\//);
    await expect(panel.locator('[data-casey-panel-tier="staff"]')).toHaveAttribute(
      'aria-checked',
      'true'
    );
  });

  test('intensity off hides greeting and uses sleep pose on hub', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);

    await page.locator('#casebook-prefs-btn').click();
    await caseyPanel(page).locator('[data-casey-intensity="off"]').click();

    await expect(page.locator('#casey-hub-greeting')).toBeHidden();
    await expect(page.locator('[data-casey-hub-avatar]')).toHaveAttribute('src', /sleep\.webp/);
  });

  test('panel tier stays synced with case tone switcher', async ({ page }) => {
    await page.goto('/focus-visible-not-outline-none/');
    await waitForCaseyCompanion(page);

    await page.locator('.case-tone__btn[data-tone="mid"]').first().click();
    await expect
      .poll(async () => page.evaluate(() => localStorage.getItem('casebook-tone')))
      .toBe('mid');

    await page.locator('#casebook-prefs-btn').click();
    await caseyPanel(page).locator('[data-casey-panel-tier="staff"]').click();

    await expect(page.locator('.case-tone__btn[data-tone="staff"]').first()).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(page.locator('.casey-coach__name').first()).toContainText(/Staff/i);
  });

  test('the header icon follows the level and Off, and never joins the coach poses', async ({ page }) => {
    await page.goto('/key-prop-identity/');
    await waitForCaseyCompanion(page);
    const icon = page.locator('#casebook-prefs-btn img');
    await expect(page.locator('.casey-coach__avatar').first()).toHaveAttribute('src', /\/point\.webp/);
    await expect(icon).toHaveAttribute('src', /\/junior\/idle\.webp/);

    await page.locator('#casebook-prefs-btn').click();
    await caseyPanel(page).locator('[data-casey-panel-tier="staff"]').click();
    await expect(icon).toHaveAttribute('src', /\/staff\/idle\.webp/);
    await caseyPanel(page).locator('[data-casey-intensity="off"]').click();
    await expect(icon).toHaveAttribute('src', /\/staff\/sleep\.webp/);
  });

  test('header trigger avatar is not clipped by the header row', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);

    const trigger = page.locator('#casebook-prefs-btn');
    const frame = trigger.locator('.casey-avatar-frame');
    await expect(frame).toBeVisible();

    const [triggerBox, frameBox] = await Promise.all([trigger.boundingBox(), frame.boundingBox()]);
    if (!triggerBox || !frameBox) throw new Error('bounding box unavailable');

    // The avatar frame must sit fully inside the trigger button — a frame
    // taller than the 44px button (no per-context size override) gets
    // vertically centered by flexbox and overflows both edges, clipping
    // the avatar above the header row.
    expect(frameBox.y).toBeGreaterThanOrEqual(triggerBox.y);
    expect(frameBox.y + frameBox.height).toBeLessThanOrEqual(triggerBox.y + triggerBox.height);
  });
});

test.describe('Casey settings on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  const openFromMenu = async (page: Page) => {
    await page.locator('#hamburger').click();
    await page.locator('#mobile-nav [data-casey-open-settings]').click();
  };

  test('opens as a bottom sheet that the scrim, the close button and Escape close', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    const panel = caseyPanel(page);
    const settled = () => panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));

    await openFromMenu(page);
    await expect(panel).toBeVisible();
    await settled();
    const box = await panel.boundingBox();
    if (!box) throw new Error('bounding box unavailable');
    expect(box.x).toBe(0);
    expect(box.width).toBe(375);
    expect(Math.round(box.y + box.height)).toBe(812);

    await page.mouse.click(187, 20);
    await expect(panel).toBeHidden();

    await openFromMenu(page);
    await panel.locator('[data-casey-panel-close]').click();
    await expect(panel).toBeHidden();
    await expect(page.locator('#hamburger')).toBeFocused();

    await openFromMenu(page);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  });

  test('Casey settings in the phone menu opens the same sheet', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await page.locator('#hamburger').click();
    await page.locator('[data-casey-open-settings]').click();
    await expect(caseyPanel(page)).toBeVisible();
    await expect(page.locator('#mobile-nav')).not.toHaveClass(/open/);
  });

  test('milestones show which are earned', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('casebook-companion-v1', JSON.stringify({ milestones: ['first-case-completed'] }));
    });
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await openFromMenu(page);
    const items = caseyPanel(page).locator('[data-casey-milestones] li');
    await expect(items).toHaveCount(5);
    await expect(items.first()).toHaveClass(/casey-milestone--done/);
    await expect(items.first()).toContainText('First case completed, earned');
    await expect(items.nth(1)).toContainText('not yet earned');
  });
});
