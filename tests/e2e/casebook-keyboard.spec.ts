import { test, expect } from '@playwright/test';

const focused = (page: import('@playwright/test').Page) => page.evaluate(() => document.activeElement?.className ?? '');

test('back to top works from the keyboard and keeps focus on the page', async ({ page }) => {
  await page.goto('/book/01-debounce-throttle/');
  const btn = page.locator('#casebook-back-top');
  await expect(btn).toBeHidden();
  const scrollTo = (top: number) => page.evaluate((y) => new Promise((done) => {
    addEventListener('scroll', () => requestAnimationFrame(done), { once: true });
    window.scrollTo({ top: y, behavior: 'instant' });
  }), top);
  await scrollTo(2000);
  await expect(btn).toBeHidden();
  await scrollTo(1800);
  await expect(btn).toBeVisible();
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  expect(await focused(page)).toContain('casebook-header__logo');
});

for (const width of [1024, 1440]) {
  test(`Tab past either end of Casey's settings closes them at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/writing/', { waitUntil: 'networkidle' });
    const btn = page.locator('[aria-controls="casebook-prefs-menu"]');
    const menu = page.locator('#casebook-prefs-menu');
    const inside = () => menu.evaluate((m) => m.contains(document.activeElement));

    await btn.press('Enter');
    await expect(menu).toBeVisible();
    expect(await inside()).toBe(true);
    let steps = 0;
    while (steps < 40 && (await inside())) { await page.keyboard.press('Tab'); steps++; }
    expect(await inside()).toBe(false);
    await expect(menu).toBeHidden();

    await btn.press('Enter');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    await expect(menu).toBeHidden();
    await expect(btn).toBeFocused();
  });
}

test('the company list closes with the field and never picks a hidden option', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/library/', { waitUntil: 'networkidle' });
  const input = page.locator('#lib-company-input');
  const list = page.locator('#lib-company-listbox');

  await input.focus();
  await page.keyboard.type('goo');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL(/company=/);

  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  await expect(input).toHaveAttribute('aria-activedescendant', 'combobox-opt-0');
  await page.keyboard.press('Tab');
  expect(await list.evaluate((l: HTMLElement) => l.hidden)).toBe(true);

  await input.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/company=/);
});

test('flashcard shortcuts leave Space to the control that has focus', async ({ page }) => {
  await page.goto('/book/cards/', { waitUntil: 'networkidle' });
  const answer = page.locator('.book-card__a');
  const question = page.locator('.book-card__q');
  const theme = page.locator('#theme-pick-btn-header');
  const control = (await theme.isVisible()) ? theme : page.locator('#hamburger');

  await control.press('Space');
  await expect(control).toHaveAttribute('aria-expanded', 'true');
  await expect(answer).toBeHidden();
  await page.keyboard.press('Escape');

  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press('Space');
  await expect(answer).toBeVisible();

  const before = await question.textContent();
  await page.locator('[data-grade="1"]').press('Space');
  await expect(question).not.toHaveText(before!);
  await expect(answer).toBeHidden();
});
