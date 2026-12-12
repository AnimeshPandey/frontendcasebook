import { test, expect } from '@playwright/test';

test('chapter check: an answer reveals the right option and the reasoning', async ({ page }) => {
  await page.goto('/book/01-debounce-throttle/');
  const q = page.locator('.book-q').first();
  await q.locator('.book-q__opt').first().click();
  await expect(q.locator('.book-q__opt.is-right')).toHaveCount(1);
  await expect(q.locator('.book-q__why')).toBeVisible();
});

test('quiz feedback is one live region that exists before the answer', async ({ page }) => {
  await page.goto('/book/quiz/');
  await expect(page.locator('[data-quiz-root]')).not.toHaveAttribute('aria-live', /.*/);
  const why = page.locator('[data-quiz-root] .book-q__why');
  await expect(why).toHaveAttribute('role', 'status');
  await expect(why).toBeAttached();
  expect(await why.evaluate((e) => e.hidden || getComputedStyle(e).display === 'none')).toBe(false);
  await expect(page.locator('[data-quiz-root] [aria-live], [data-quiz-root] [role="status"]')).toHaveCount(1);
  await page.locator('[data-quiz-root] .book-q__opt').first().click();
  await expect(why).toHaveText(/^(Right|Not quite)\. /);
});

test('daily question: answering starts a streak that survives a reload', async ({ page }) => {
  await page.goto('/book/quiz/');
  await page.locator('[data-quiz-root] .book-q__opt').first().click();
  await expect(page.locator('[data-quiz-root] .book-q__why')).toContainText('Chapter');
  await expect(page.locator('[data-streak]')).toHaveText('1-day streak');
  await page.reload();
  await expect(page.locator('[data-quiz-root] .book-q__opt[aria-disabled]')).toHaveCount(4);
});

test('flashcards: flip then grade moves to the next card', async ({ page }) => {
  await page.goto('/book/cards/');
  const first = await page.locator('.book-card__q').textContent();
  await page.getByRole('button', { name: /Show answer/ }).click();
  await expect(page.locator('.book-card__a')).toBeVisible();
  await expect(page.getByRole('button', { name: /Knew it/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.book-card__q')).not.toHaveText(first || '');
  await expect(page.locator('[data-cards-count]')).toHaveText('0 due, 15 new');
});

test('case page links to the book', async ({ page }) => {
  await page.goto('/fetch-race-abort/');
  await expect(page.getByRole('heading', { name: 'Go deeper in the book' })).toBeVisible();
  await expect(page.locator('.case-book a[href="/book/08-abort-races-and-stale/"]')).toBeVisible();
});
