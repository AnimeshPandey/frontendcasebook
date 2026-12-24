import { test, expect } from '@playwright/test';
import liveSlugs from '../fixtures/live-slugs.json' assert { type: 'json' };
import { seedDueReviews } from './helpers';

const due = liveSlugs.slice(0, 3);

test('the review deck keeps focus while grading, and hands it to the summary', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(seedDueReviews, due);
  await page.goto('/review/');
  const deck = page.locator('#review-deck');
  const status = page.locator('[data-deck-status]');
  await deck.locator('.review-card__link').focus();
  await page.keyboard.press('ArrowRight');
  await expect(status).toHaveText(`Card 2 of ${due.length}`);
  await expect(deck.locator('.review-card__link')).toBeFocused();
  await deck.getByRole('button', { name: 'Re-read it' }).focus();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText(`Card 3 of ${due.length}`);
  await expect(deck.getByRole('button', { name: 'Re-read it' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('Review done');
  await expect(deck.locator('.review-card--done h3')).toBeFocused();
});
