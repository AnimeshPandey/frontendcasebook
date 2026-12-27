import { test, expect, type Page } from '@playwright/test';

// Demos whose point is what a click or a key does, so loading them proves nothing.
async function openDemo(page: Page, slug: string, state: 'broken' | 'fixed') {
  await page.goto(`/${slug}/`);
  const toggle = page.locator(`.case-demo__btn[data-demo-state="${state}"]`);
  await toggle.scrollIntoViewIfNeeded();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  return page.locator('.case-demo__viewport');
}

test('a button with no type sends the form on Enter, type="button" does not', async ({ page }) => {
  for (const [state, sender] of [['broken', 'Show password'], ['fixed', 'Sign in']] as const) {
    const demo = await openDemo(page, 'button-submits-the-form', state);
    await demo.getByLabel('Password').press('Enter');
    await expect(demo.getByRole('status')).toContainText(`by "${sender}"`);
  }
  const demo = await openDemo(page, 'button-submits-the-form', 'fixed');
  await demo.getByRole('button', { name: 'Show password' }).click();
  await expect(demo.getByRole('status')).toContainText('Nothing was sent');
  await demo.getByRole('button', { name: 'Sign in' }).click();
  await expect(demo.getByRole('status')).toContainText('by "Sign in"');
});

test('the dialog closes from its Close button, and lets the page scroll again', async ({ page }) => {
  for (const state of ['broken', 'fixed'] as const) {
    const demo = await openDemo(page, 'modal-scrolls-page-behind', state);
    await demo.getByRole('button', { name: 'Open the dialog' }).click();
    const dialog = demo.locator('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('overflow-y', state === 'fixed' ? 'hidden' : 'visible');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'visible');
  }
});

test('shortening a name reports a cut only when a character was cut', async ({ page }) => {
  for (const [state, name, cut] of [
    ['broken', 'Al👨‍👩‍👧', true], ['broken', '😀ab', false], ['broken', 'e\u0301ab', false], ['broken', '', false], ['fixed', 'Al👨‍👩‍👧', false],
  ] as const) {
    const demo = await openDemo(page, 'emoji-counts-as-eight', state);
    await demo.getByLabel('Display name').fill(name);
    await demo.getByRole('button', { name: 'Keep the first 3' }).click();
    const out = demo.getByRole('status');
    await expect(out).toContainText('Counted');
    await expect(out.getByText('A character was cut apart.')).toHaveCount(cut ? 1 : 0);
  }
});
