import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';

test('chapter check: an answer reveals the right option and the reasoning', async ({ page }) => {
  await page.goto('/book/01-debounce-throttle/');
  const q = page.locator('.book-q').first();
  await q.locator('.book-q__opt').first().click();
  await expect(q.locator('.book-q__opt.is-right')).toHaveCount(1);
  await expect(q.locator('.book-q__why')).toBeVisible();
});

test('a chapter opens on a live case demo, and a chart below the screen grows once it is scrolled to', async ({ page }) => {
  await page.goto('/book/01-debounce-throttle/');
  const bench = page.locator('.book-try .case-demo');
  await expect(bench.locator('[data-demo-state="broken"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(bench.locator('.case-demo__interactive')).toBeVisible();
  await expect(page.locator('.book-try a[href="/debounce-vs-throttle-search/"]')).toBeVisible();
  const chart = page.locator('.book-chart').last();
  await expect(chart).toHaveAttribute('data-grow', '');
  await chart.scrollIntoViewIfNeeded();
  await expect(chart).not.toHaveAttribute('data-grow', '');
});

test("a demo's monospaced readout uses the site's code font, not the browser default", async ({ page }) => {
  await page.goto('/book/01-debounce-throttle/');
  const code = await page.locator('main code').first().evaluate((el) => getComputedStyle(el).fontFamily);
  await expect(page.locator('.book-try .dk-mono').first()).toHaveCSS('font-family', code);
});

test('a chapter with no matching case demo has no demo section', async ({ page }) => {
  await page.goto('/book/16-drag-drop-reorder/');
  await expect(page.locator('.book-try')).toHaveCount(0);
  await expect(page.locator('.book-chart').first()).toBeVisible();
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

test('flashcards: the site Motion setting stops the card flying out', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('casebook-prefs-v1', JSON.stringify({ motion: 'reduce' }));
    const animate = Element.prototype.animate;
    window.__flights = 0;
    Element.prototype.animate = function (...a) { if (this.closest('[data-deck]')) window.__flights++; return animate.apply(this, a); };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/book/cards/');
  const first = await page.locator('.book-card__q').textContent();
  await page.getByRole('button', { name: /Show answer/ }).click();
  await page.getByRole('button', { name: /Knew it/ }).click();
  await expect(page.locator('.book-card__q')).not.toHaveText(first || '');
  expect(await page.evaluate(() => window.__flights)).toBe(0);
});

test('drill: hint, answer, rating, and the rating lands in the flashcards schedule', async ({ page }) => {
  await page.goto('/book/drill/');
  const q = page.locator('.book-card__q');
  const first = await q.textContent();
  await expect(q).not.toBeFocused();
  await expect(page.locator('[role=timer]')).toHaveText(/Think time left: 1:00|0:5\d/);
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.locator('.book-drill__hint')).toContainText('Chapter 01,');
  await page.getByRole('button', { name: "Show the book's answer" }).click();
  await expect(page.locator('.book-card__a')).toContainText('The interviewer follows up:');
  await expect(page.getByRole('button', { name: 'Nailed it' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(q).not.toHaveText(first || '');
  await expect(q).toBeFocused();
  const store = await page.evaluate(() => JSON.parse(localStorage.getItem('casebook-book-v1')).cards);
  expect(Object.values(store)).toEqual([[1, expect.any(Number)]]);
  await page.goto('/book/cards/');
  await expect(page.locator('[data-cards-count]')).toHaveText('0 due, 15 new');
});

test('drill: a recorded answer plays back from the tab and is never sent', async ({ page }) => {
  const sent = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) sent.push(r.url()); });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(), dest = ctx.createMediaStreamDestination(), osc = ctx.createOscillator();
      osc.connect(dest); osc.start();
      return dest.stream;
    };
  });
  await page.goto('/book/drill/');
  await page.getByRole('button', { name: 'Record my answer' }).click();
  await expect(page.locator('[data-drill-status]')).toHaveText(/Recording\./);
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Stop recording' }).click();
  await expect(page.getByLabel('Your recorded answer')).toHaveAttribute('src', /^blob:/);
  await expect(page.getByRole('button', { name: 'Record again' })).toBeVisible();
  expect(sent).toEqual([]);
});

test('case page links to the book', async ({ page }) => {
  await page.goto('/fetch-race-abort/');
  await expect(page.getByRole('heading', { name: 'Go deeper in the book' })).toBeVisible();
  await expect(page.locator('.case-book a[href="/book/08-abort-races-and-stale/"]')).toBeVisible();
});

test('challenge page: hints and the answer stay closed until opened, and the answer is a diff', async ({ page }) => {
  await page.goto('/book/challenges/');
  await page.getByRole('link', { name: /^Hints and the answer\s+for Debounce & Throttle$/ }).click();
  await expect(page).toHaveURL(/\/book\/challenges\/01-debounce-throttle\/$/);
  await expect(page.locator('.book-cx__item')).toHaveCount(2);
  const reveals = page.locator('details.book-reveal');
  await expect(reveals).toHaveCount(5);
  for (const d of await reveals.all()) await expect(d).not.toHaveAttribute('open', '');
  const diff = page.locator('.book-diff ins').first();
  await expect(diff).toBeHidden();
  await page.getByText('The reference solution').click();
  await expect(diff).toBeVisible();
  await expect(diff).toHaveText(/^\+/);
});

test('how we know: a chapter links its fact-check record, which shows what changed first', async ({ page }) => {
  await page.goto('/book/01-debounce-throttle/');
  await page.getByRole('link', { name: 'Each claim, its source and what changed' }).click();
  await expect(page).toHaveURL(/\/book\/checks\/01-debounce-throttle\/$/);
  await expect(page.locator('.book-checks h2').first()).toHaveText('What changed (10)');
  await expect(page.locator('.book-claim:visible')).toHaveCount(10);
  await page.getByText('Show the 20 claims').click();
  await expect(page.locator('.book-claim:visible')).toHaveCount(30);
});

test('comparisons: the filter narrows chapters and says how many match', async ({ page }) => {
  await page.goto('/book/comparisons/');
  const all = await page.locator('[data-compare]').count();
  // Only chapters whose demo prints titled comparisons are listed.
  const { compared } = JSON.parse(readFileSync(join(__dirname, '../../src/_data/fdm/meta.json'), 'utf8'));
  expect(all).toBe(compared);
  await page.getByRole('searchbox', { name: 'Filter comparisons' }).fill('retries');
  await expect(page.locator('[data-compare-count]')).toHaveText(/^\d+ chapters?$/);
  const shown = await page.locator('[data-compare]:visible').count();
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThan(all);
});
