import { test, expect } from '@playwright/test';

const PAGE = '/interview/questions/';
const sideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a round asks, reveals, rates and says what to read again, and remembers it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PAGE);
  await page.getByRole('radio', { name: '5 questions' }).check();
  await expect(page.locator('[data-iq-pool]')).toContainText('questions match. You have rated 0');
  await page.getByRole('button', { name: 'Start' }).click();

  for (const [i, rating] of ['Missed it', 'Partly', 'Solid', 'Solid', 'Solid'].entries()) {
    await expect(page.locator('[data-iq-count]')).toHaveText(`Question ${i + 1} of 5`);
    await expect(page.locator('[data-iq-question]')).toBeFocused();
    await expect(page.locator('[data-iq-answer]')).toBeHidden();
    await page.getByRole('button', { name: 'Show the strong answer' }).click();
    await expect(page.locator('[data-iq-answer]')).toContainText('Strong answer');
    await expect(page.locator('[data-iq-answer]')).toContainText('Red flags');
    await page.getByRole('button', { name: rating, exact: true }).click();
  }
  await expect(page.locator('[data-iq-score]')).toHaveText('3 solid, 1 partly, 1 missed');
  const again = page.locator('[data-iq-revisit] a');
  await expect(again).toHaveCount(2);
  const href = await again.first().getAttribute('href');

  await page.getByRole('button', { name: 'Another round' }).click();
  await expect(page.locator('[data-iq-pool]')).toContainText('You have rated 5, and 1 of those is due');
  // The link lands on the question in its guide.
  await page.goto(href!);
  await expect(page.locator(`[id="${href!.split('#')[1]}"]`)).toBeVisible();
  expect(errors).toEqual([]);
});

test('a guide links to its own questions, asked in order', async ({ page }) => {
  await page.goto('/guides/backend/idempotency-keys/');
  const first = await page.locator('h2#interview-questions ~ h3').first().textContent();
  await page.getByRole('link', { name: 'Answer these one at a time' }).click();
  await expect(page.locator('[data-iq-only]')).toContainText('one guide');
  await expect(page.getByRole('radio', { name: 'Backend' })).toBeHidden();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('[data-iq-question]')).toHaveText(first!.replace(/\s*\((junior|mid|senior|staff)\)\s*$/, ''));
});

test('every role and area has questions, and picked areas narrow them', async ({ page }) => {
  await page.goto(PAGE);
  for (const name of ['Backend', 'AI engineer', 'Forward deployed', 'Frontend']) {
    await page.getByRole('radio', { name }).check();
    await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
    await expect(page.locator('[data-iq-pool]')).toContainText('questions match');
  }
  await page.getByRole('radio', { name: 'Areas I pick' }).check();
  await expect(page.locator('[data-iq-pool]')).toContainText('No questions match');
  await expect(page.getByRole('button', { name: 'Start' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'System design' }).check();
  await expect(page.locator('[data-iq-pool]')).toContainText('questions match');
});

test('a round fits a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 700 });
  await page.goto(PAGE);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Show the strong answer' }).click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('without JavaScript every question is listed with a link to its answer', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 700 } });
  const page = await context.newPage();
  await page.goto(PAGE);
  await expect(page.locator('[data-iq-setup]')).toBeHidden();
  await page.locator('.iq-all summary').filter({ hasText: 'Backend' }).click();
  await expect(page.locator('.iq-all a[href*="/guides/backend/idempotency-keys/#"]').first()).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await context.close();
});
