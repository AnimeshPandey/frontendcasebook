import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const rounds = createRequire(__filename)('../../src/_data/machineCoding.js')();
const sideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const round of rounds) {
  const total = round.requirements.length;

  test(`${round.slug}: the starter fails a test and one solution passes them all`, async ({ page }) => {
    // Each test of a round loads the page afresh, so a run takes a while on a loaded runner.
    test.slow();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/machine-coding/${round.slug}/`);
    const box = page.locator('casebook-sandbox');
    const status = box.locator('.lesson-status');
    // The editor loads once it is near the screen.
    await box.locator('.lesson-editor').scrollIntoViewIfNeeded();
    const editor = box.locator('.cm-content');
    await expect(editor).toBeVisible();

    await box.getByRole('button', { name: 'Run the tests' }).click();
    await expect(status).toHaveText(new RegExp(`^\\d of ${total} tests pass\\.$`), { timeout: 60_000 });
    expect(await status.textContent()).not.toBe(`${total} of ${total} tests pass.`);

    await editor.fill(round.solution);
    await box.getByRole('button', { name: 'Run the tests' }).click();
    // The starter is meant to leave failures unhandled. Only the solution's run counts.
    errors.length = 0;
    await expect(status).toHaveText(`All ${total} tests pass.`, { timeout: 60_000 });
    expect(errors).toEqual([]);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

test('a round reads in full without JavaScript, and fits a narrow screen', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 280, height: 700 } });
  const page = await context.newPage();
  await page.goto(`/machine-coding/${rounds[0].slug}/`);
  await expect(page.getByRole('heading', { name: 'Requirements' })).toBeVisible();
  await expect(page.locator('casebook-sandbox pre')).toContainText('casebook/net');
  await page.getByText('One way to do it').click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.goto('/machine-coding/');
  await expect(page.getByRole('link', { name: rounds[0].title })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await context.close();
});

test('a round with its results and preview fits a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 700 });
  await page.goto(`/machine-coding/${rounds[0].slug}/`);
  const box = page.locator('casebook-sandbox');
  await box.locator('.lesson-editor').scrollIntoViewIfNeeded();
  await expect(box.locator('.cm-content')).toBeVisible();
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(box.locator('.lesson-status')).toContainText('tests pass', { timeout: 30_000 });
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});
