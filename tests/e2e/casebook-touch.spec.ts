import { test, expect, type Page, type Locator } from '@playwright/test';
import { resetCasebookStorage } from './helpers';

// Real touch sequences through CDP, so pointer capture, touch-action and pointercancel behave as on a phone.
test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || !isMobile, 'CDP touch needs a mobile Chromium');

async function drag(page: Page, el: Locator, dx: number, dy: number, ms = 160) {
  const box = (await el.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + Math.min(box.height / 2, 24);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }] });
    await page.waitForTimeout(ms / 8);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.beforeEach(async ({ page }) => { await resetCasebookStorage(page); });

test('review deck: a short drag springs back, a swipe right grades the card', async ({ page }) => {
  await page.addInitScript(() => {
    const slug = 'focus-visible-not-outline-none';
    const completedAt = new Date(Date.now() - 7.5 * 86400000).toISOString();
    localStorage.setItem('casebook-companion-v1', JSON.stringify({
      v: 1, tone: 'junior', visitedHub: true, casesStarted: [slug], casesCompleted: [slug], libraryOpened: false, lastSlug: slug,
      lastVisitAt: null, milestones: ['first-case-completed'], dismissedTips: [], caseyIntensity: 'full',
      caseProgress: { [slug]: { chapter: 'takeaway', pct: 1, completedAt } }, confettiSeenSlugs: [],
    }));
  });
  await page.goto('/review/');
  const status = page.locator('[data-deck-status]');
  await expect(status).toHaveText('Card 1 of 1');
  const top = page.locator('.review-card').last();
  await drag(page, top, 30, 0, 600);
  await expect(status).toHaveText('Card 1 of 1');
  await drag(page, top, 200, 0);
  await expect(status).toHaveText('Review done');
  await expect(page.locator('.review-card--done')).toContainText('1 of 1 remembered');
});

test('flashcards: a tap flips the card, a swipe grades it', async ({ page }) => {
  await page.goto('/book/cards/');
  const card = page.locator('.book-card').first();
  const first = await page.locator('.book-card__q').textContent();
  await drag(page, card, 0, 0, 40);
  await expect(page.locator('.book-card__a')).toBeVisible();
  await drag(page, card, 200, 0);
  await expect(page.locator('.book-card__q')).not.toHaveText(first || '');
  await expect(page.locator('[data-cards-count]')).toHaveText('0 due, 15 new');
});

test('Casey settings sheet closes on a swipe down from its header', async ({ page }) => {
  await page.goto('/about/');
  await page.locator('#hamburger').tap();
  await page.locator('#mobile-nav [data-casey-open-settings]').tap();
  const menu = page.locator('#casebook-prefs-menu');
  await expect(menu).toBeVisible();
  await menu.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
  await drag(page, menu.locator('[data-casey-panel-grab]'), 0, 140);
  await expect(menu).toBeHidden();
});

test('story mode: a swipe left moves on, a swipe right goes back', async ({ page }) => {
  await page.goto('/inp-long-tasks/?story=1');
  const stage = page.locator('.story__stage');
  await expect(page.locator('.story__count')).toHaveText(/^1 \//);
  await drag(page, stage, -160, 0);
  await expect(page.locator('.story__count')).toHaveText(/^2 \//);
  await drag(page, stage, 160, 0);
  await expect(page.locator('.story__count')).toHaveText(/^1 \//);
});
