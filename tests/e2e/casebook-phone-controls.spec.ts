import { test, expect, type Page } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

// Look A tucks the dock away while the demo is on screen.
const pastDemo = (page: Page) => page.locator('[data-chapter="hook"] h2').evaluate((h) => h.scrollIntoView({ behavior: 'instant' }));

for (const width of [375, 320]) {
  test.describe(`phone ${width}px`, () => {
    test.use({ viewport: { width, height: width === 320 ? 640 : 812 }, isMobile: true, hasTouch: true });
    test.beforeEach(async ({ page }) => { await resetCasebookStorage(page); });

    test('the dock keeps its height, plays and pauses, and opens upwards with the rest', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      await pastDemo(page);
      const dock = page.locator('#casey-dock');
      const toggle = dock.getByRole('button', { name: "Casey's notes and chapters" });
      const voice = dock.locator('.casey-coach__voice');
      const height = (await dock.boundingBox())!.height;
      expect(height).toBeLessThanOrEqual(90);

      await voice.tap();
      await expect(voice).toHaveAccessibleName('Pause');
      await voice.tap();
      await expect(voice).toHaveAccessibleName('Resume');
      expect((await dock.boundingBox())!.height).toBeCloseTo(height, 1);

      await expect(dock.locator('.case-chapters')).toBeHidden();
      await toggle.tap();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(dock.locator('.case-chapters')).toBeVisible();
      const explain = dock.locator('.casey-coach__explain');
      await explain.tap();
      await expect(explain).toHaveText(/Explain differently, \w+ level/);
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');

      await page.keyboard.press('Escape');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toBeFocused();
      await expect(dock.locator('.case-chapters')).toBeHidden();
    });

    test('a chapter in the dock jumps there, clear of the bar, and closes the dock', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      await pastDemo(page);
      const dock = page.locator('#casey-dock');
      const toggle = dock.locator('.casey-coach__toggle');
      await toggle.tap();
      await dock.getByRole('link', { name: 'Pattern at a glance' }).tap();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      const heading = page.getByRole('heading', { name: 'Pattern at a glance' });
      await expect(dock.locator('.casey-coach__pos')).toHaveText('Chapter 6 of 9');
      const bar = (await page.locator('.platform-header').boundingBox())!;
      await expect.poll(async () => (await heading.boundingBox())!.y - bar.height).toBeGreaterThanOrEqual(0);
    });

    test('closing the dock sets the page padding once, not on every frame', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      await pastDemo(page);
      const dock = page.locator('#casey-dock');
      const toggle = dock.locator('.casey-coach__toggle');
      await toggle.tap();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await page.evaluate(() => {
        const w = window as unknown as { dockWrites: number };
        w.dockWrites = 0;
        new MutationObserver(() => { w.dockWrites++; }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
      });
      await toggle.tap();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      const dockH = async () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--casey-dock-h'));
      await expect.poll(async () => (await dock.evaluate((d: HTMLElement) => `${d.offsetHeight}px`)) === (await dockH())).toBe(true);
      await page.waitForTimeout(600);
      expect(await page.evaluate(() => (window as unknown as { dockWrites: number }).dockWrites)).toBeLessThanOrEqual(1);
    });

    test('the dock leaves while you type and comes back after', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const dock = page.locator('#casey-dock');
      const field = page.locator('.case-demo input:not([type="checkbox"])').first();
      await field.tap();
      await pastDemo(page);
      await expect.poll(() => page.evaluate(() => document.documentElement.hasAttribute('data-bench-in-view'))).toBe(false);
      await expect(dock).toBeHidden();
      await field.evaluate((el) => (el as HTMLElement).blur());
      await expect(dock).toBeVisible();
    });

    test('Casey settings opened from the dock gives focus back to the dock', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      await pastDemo(page);
      const toggle = page.locator('#casey-dock .casey-coach__toggle');
      await toggle.tap();
      await page.locator('#casey-dock [data-casey-open-settings]').tap();
      await expect(page.locator('#casebook-prefs-menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#casebook-prefs-menu')).toBeHidden();
      await expect(toggle).toBeFocused();
    });

    test('the closed drawer is inert; Casey settings opened from it returns focus to the menu button', async ({ page }) => {
      await page.goto('/key-prop-identity/');
      await waitForCaseyCompanion(page);
      const nav = page.locator('#mobile-nav');
      await expect.poll(() => nav.evaluate((el) => (el as HTMLElement).inert)).toBe(true);
      await page.locator('#hamburger').tap();
      await expect(nav).toHaveClass(/open/);
      expect(await nav.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
      await nav.locator('[data-casey-open-settings]').tap();
      await expect(nav).not.toHaveClass(/open/);
      await expect(page.locator('#casebook-prefs-menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#hamburger')).toBeFocused();
    });

    test('library filters: the sheet filters by topic and Clear resets', async ({ page }) => {
      await page.goto('/library/');
      const count = page.locator('#lib-result-count');
      const total = (await count.textContent())!.trim();
      await page.locator('#library-filter-toggle').tap();
      const sheet = page.locator('#library-filter-sheet');
      await expect(sheet).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(page.locator('#library-filter-toggle')).toBeFocused();
      await page.locator('#library-filter-toggle').tap();
      await expect(sheet).toBeVisible();
      expect(await sheet.locator('.chip-group').evaluate((g) => {
        const box = g.getBoundingClientRect();
        return [...g.children].filter((c) => c.getBoundingClientRect().bottom > box.bottom + 1).length;
      })).toBe(0);
      await sheet.locator('.chip[data-filter="category"]:not([data-value=""])').first().tap();
      await page.locator('#lib-sheet-apply').tap();
      await expect(sheet).toBeHidden();
      await expect(count).not.toHaveText(total);
      await expect(page.locator('#library-filter-badge')).toBeVisible();
      await page.locator('#library-filter-toggle').tap();
      await page.locator('#lib-sheet-clear').tap();
      await expect(sheet).toBeHidden();
      await expect(count).toHaveText(total);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  });
}

test.describe('glossary', () => {
  const belowStrip = (page: Page, sel: string) => expect.poll(() => page.evaluate((s) => {
    const strip = document.querySelector('.glossary-az')!.getBoundingClientRect().bottom;
    const t = document.querySelector(s)!.getBoundingClientRect().top;
    return t >= strip && t < strip + 40;
  }, sel), { message: sel }).toBe(true);

  test('every term is open, and the filter narrows them, greys empty letters and keeps the query in the URL', async ({ page }) => {
    await page.goto('/glossary/');
    const total = await page.locator('.glossary-term').count();
    await expect(page.locator('.glossary-term:visible')).toHaveCount(total);
    await expect(page.locator('.glossary-az [aria-disabled]')).toHaveText(['Q', 'Z']);
    const filter = page.getByRole('searchbox', { name: 'Filter the glossary' });
    await filter.fill('hydration');
    await expect(page.locator('#glossary-count')).toHaveText(new RegExp(`^\\d+ of ${total} terms$`));
    await expect(page.locator('#hydration')).toBeVisible();
    await expect(page.locator('#passkey')).toBeHidden();
    await expect(page.locator('.glossary-az a[data-letter="P"]')).toHaveAttribute('aria-disabled', 'true');
    await expect(page).toHaveURL(/\?q=hydration$/);
    await filter.press('Escape');
    await expect(filter).toHaveValue('');
    await expect(page.locator('.glossary-term:visible')).toHaveCount(total);
    await expect(page).toHaveURL(/\/glossary\/$/);
  });

  test('a filter with no match offers the site search, and a shared filter link opens filtered', async ({ page }) => {
    await page.goto('/glossary/?q=zzqx');
    await expect(page.getByRole('searchbox', { name: 'Filter the glossary' })).toHaveValue('zzqx');
    await expect(page.locator('[data-glossary-empty]')).toBeVisible();
    await expect(page.locator('[data-glossary-search]')).toHaveAttribute('href', /\/search\/\?q=zzqx$/);
  });

  test('the A to Z jumps below the sticky strip and marks the letter', async ({ page }) => {
    await page.goto('/glossary/');
    await page.locator('.glossary-az a[data-letter="S"]').click();
    await belowStrip(page, '#letter-s');
    await expect(page.locator('.glossary-az a[data-letter="S"]')).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('.glossary-az a[data-letter="S"]')).toBeInViewport();
  });

  test('a link to one term lands on it below the strip', async ({ page }) => {
    await page.goto('/glossary/#hydration');
    await page.evaluate(() => document.fonts.ready);
    await belowStrip(page, '#hydration');
    const other = await page.locator('#letter-s').locator('xpath=..').locator('.glossary-term').nth(5).getAttribute('id');
    await page.evaluate((id) => { location.hash = id!; }, other);
    await belowStrip(page, `#${other}`);
    await expect(page).toHaveURL(new RegExp(`#${other}$`));
  });

  test('going back from a case returns to the same place', async ({ page }) => {
    await page.goto('/glossary/');
    const link = page.locator('.glossary-src a[href^="/"]:not([href^="/book/"])').nth(120);
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page.locator('.glossary')).toHaveCount(0);
    await page.goBack();
    await expect(link).toBeInViewport();
  });
});

test("closing Casey's tour returns to the button that opened it", async ({ page }) => {
  await page.goto('/cases/');
  const btn = page.locator('[data-casey-tour]');
  await btn.click();
  await expect(page.locator('.casey-onboarding__overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.casey-onboarding__overlay')).toHaveCount(0);
  await expect(btn).toBeFocused();
});

// The 44 px targets only apply to a finger, so this needs a touch screen.
test.describe('glossary on a touch screen', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test('no source link covers another', async ({ page }) => {
    await page.goto('/glossary/');
    const covered = await page.locator('.glossary-src').evaluateAll((rows) => rows.flatMap((row) => {
      // One box for each line a link is on: a wrapped link's outline box would span its neighbours.
      const boxes = [...row.querySelectorAll('a')].flatMap((a) => [...a.getClientRects()].map((r) => ({ href: a.getAttribute('href'), r })));
      return boxes.filter((a, i) => boxes.slice(i + 1).some((b) =>
        a.href !== b.href && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2)).map((a) => a.href);
    }));
    expect(covered).toEqual([]);
  });
});
