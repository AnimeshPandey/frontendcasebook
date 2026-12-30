import { test, expect } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

test.describe('Casebook hub', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('hub loads with grid and Casey panel', async ({ page }) => {
    await page.goto('/cases/');
    await expect(page.getByRole('heading', { level: 1, name: /^All \d+ cases$/ })).toBeVisible();
    await expect(page.locator('[data-casey-hub]')).toBeVisible();
    await expect(page.locator('#hub-grid')).toBeVisible();
    await expect(page.locator('#track-filter')).toBeVisible();
  });

  test('opens on a live bug in its broken state, and the next button swaps in another', async ({ page }) => {
    await page.goto('/');
    const bench = page.locator('[data-bench-slot] .case-demo');
    await expect(bench.locator('[data-demo-state="broken"]')).toHaveAttribute('aria-pressed', 'true');
    const first = (await bench.getAttribute('data-demo-slug')) ?? '';
    await page.click('[data-bench-next]');
    await expect(bench).not.toHaveAttribute('data-demo-slug', first);
    await expect(bench.locator('[data-demo-state="broken"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.home-bench__from a')).toHaveAttribute('href', /^\/[a-z0-9-]+\/$/);
  });

  test('harder cases are marked "Advanced", with no lock', async ({ page }) => {
    await page.goto('/cases/');
    const badges = page.locator('.case-card__badge--advanced');
    await expect(badges.first()).toHaveText('Advanced');
    expect(await badges.count()).toBeGreaterThan(50);
    await expect(page.locator('#hub-grid')).not.toContainText('🔒');
  });

  test('progress strip stays hidden until a case is started', async ({ page }) => {
    await page.goto('/cases/');
    await expect(page.locator('[data-casebook-hub-progress]')).toBeHidden();
  });

  test('progress strip shows live total', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('casebook-companion-v1', JSON.stringify({ lastSlug: 'key-prop-identity' }));
    });
    await page.goto('/cases/');
    await expect(page.locator('[data-casebook-hub-progress]')).toBeVisible();
    await expect(page.locator('[data-casebook-progress-meta]')).toContainText(/live cases/i);
  });

  test('Casey companion API is available', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    const state = await page.evaluate(() => window.CaseyCompanion?.getState());
    expect(state).toBeTruthy();
    expect(state.v).toBe(1);
  });

  test('clicking Casey avatar does not break greeting', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    const greeting = page.locator('#casey-hub-greeting');
    await expect(greeting).not.toBeEmpty();
    await page.locator('[data-casey-hub-play]').click();
    await expect(greeting).not.toBeEmpty();
  });

  test('track filter hides empty state when all tracks selected', async ({ page }) => {
    await page.goto('/cases/');
    await page.selectOption('#track-filter', '');
    await expect(page.locator('#hub-grid-empty')).toBeHidden();
    const visibleCards = page.locator('#hub-grid > li:not([hidden])');
    await expect(visibleCards.first()).toBeVisible();
  });

  test('tracks with no live cases are disabled until upcoming cases are shown', async ({ page }) => {
    await page.goto('/cases/');
    const zero = page.locator('#track-filter option', { hasText: /\(0\)\s*$/ }).first();
    test.skip(!(await zero.count()), 'No zero-count track in current manifest');
    await expect(zero).toBeDisabled();
    await page.locator('#hub-show-upcoming').click();
    await expect(zero).toBeEnabled();
  });

  test('clear filter button appears when track selected', async ({ page }) => {
    await page.goto('/cases/');
    const firstTrack = await page.locator('#track-filter option').nth(1).getAttribute('value');
    if (!firstTrack) return;
    await page.selectOption('#track-filter', firstTrack);
    await expect(page.locator('#hub-clear-filter')).toBeVisible();
    await page.click('#hub-clear-filter');
    await expect(page.locator('#track-filter')).toHaveValue('');
  });

  test('the desktop header has four groups, search, preferences and account', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones use the menu');
    await page.goto('/');
    const header = page.locator('.platform-header');
    for (const name of ['Learn', 'Practise', 'Fix a bug', 'Read']) await expect(header.getByRole('button', { name })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Search or paste an error' })).toBeVisible();
    await expect(header.getByRole('link', { name: /sign in|account/i })).toBeVisible();
    await expect(header.locator('a:visible, button:visible')).toHaveCount(8); // the logo and seven controls
    await expect(page.locator('footer').getByRole('link', { name: 'About' })).toBeVisible();
  });

  test('a group opens on click, says so, and Escape or leaving it closes it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones use the menu');
    await page.goto('/');
    const learn = page.getByRole('button', { name: 'Learn' });
    const cases = page.locator('#nav-learn').getByRole('link', { name: /^Cases/ });
    await expect(learn).toHaveAttribute('aria-expanded', 'false');
    await learn.press('Enter');
    await expect(cases).toBeVisible();
    await expect(learn).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(cases).toBeHidden();
    await expect(learn).toBeFocused();
    await learn.click();
    await expect(cases).toBeVisible();
    await page.getByRole('button', { name: 'Practise' }).click();
    await expect(cases).toBeHidden();
    await page.getByRole('button', { name: 'Practise' }).press('Enter');
    await learn.press('Enter');
    await page.locator('#casebook-prefs-btn').focus();
    await expect(cases).toBeHidden();
  });

  test('every menu address answers', async ({ page, request }) => {
    await page.goto('/');
    const hrefs = await page.locator('.nav-group__panel a').evaluateAll((links) => links.map((a) => a.getAttribute('href')!));
    expect(hrefs.length).toBeGreaterThan(18);
    for (const href of hrefs) expect((await request.get(href)).status(), href).toBe(200);
  });

  test('the desktop header fits on one row at the narrowest desktop widths', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones use the menu, not the desktop links');
    await page.goto('/');
    for (const width of [1024, 1151, 1152]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.locator('header .casebook-header__nav').getByRole('button', { name: 'Read' })).toBeVisible();
      const fit = await page.evaluate(() => ({
        rows: new Set([...document.querySelectorAll('.nav-group__btn')].map((a) => Math.round(a.getBoundingClientRect().top))).size,
        overflow: document.querySelector('.platform-header--casebook .nav-right')!.getBoundingClientRect().right - document.documentElement.clientWidth,
      }));
      expect(fit.rows, `${width}px`).toBe(1);
      expect(fit.overflow, `${width}px`).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('home list', () => {
  const cards = '#hub-grid > li:not([hidden])';

  test('shows 24 cases from every topic, then 24 more, with focus on the first new one', async ({ page }) => {
    await page.goto('/cases/');
    const live = await page.locator('#hub-grid > li[data-status="live"]').count();
    const topics = (tracks: (string | undefined)[]) => new Set(tracks).size;
    const shown = () => page.locator(cards).evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.track));
    expect(await shown()).toHaveLength(24);
    expect(topics((await shown()).slice(0, 18))).toBe(18);
    await expect(page.locator('#hub-filter-count')).toHaveText(`${live} live`);
    await expect(page.locator('#hub-more-count')).toHaveText(`24 of ${live} shown`);

    await page.evaluate(() => document.addEventListener('casey-hub-filter', () => { (window as any).__filtered = true; }));
    await page.locator('#hub-show-more').press('Enter');
    expect(await shown()).toHaveLength(48);
    expect(await page.evaluate(() => (window as any).__filtered)).toBeUndefined();
    await expect(page.locator(cards).nth(24).locator('a')).toBeFocused();
    await expect(page.locator('#hub-more-count')).toHaveText(`48 of ${live} shown`);

    while (await page.locator('#hub-show-more').isVisible()) await page.locator('#hub-show-more').click();
    expect(await shown()).toHaveLength(live);
  });

  test('keeps the longer list after opening a case and going back', async ({ page }) => {
    await page.goto('/cases/');
    await page.locator('#hub-show-more').click();
    await page.locator(cards).nth(40).locator('a').click();
    await expect(page.locator('#hub-grid')).toHaveCount(0);
    await page.goBack();
    await expect(page.locator(cards)).toHaveCount(48);
    await expect(page.locator(cards).nth(40)).toBeInViewport();
  });

  test('picking a topic lists all of it, and clearing starts again at 24', async ({ page }) => {
    await page.goto('/cases/');
    await page.locator('#hub-show-more').click();
    // The largest topic, so that paging by mistake would show.
    const [track, size] = await page.locator('#hub-grid > [data-status="live"]').evaluateAll((els) => {
      const by = new Map<string, number>();
      for (const el of els) by.set((el as HTMLElement).dataset.track!, (by.get((el as HTMLElement).dataset.track!) ?? 0) + 1);
      return [...by].sort((a, b) => b[1] - a[1])[0];
    });
    expect(size).toBeGreaterThan(24);
    await page.selectOption('#track-filter', track);
    await expect(page.locator(cards)).toHaveCount(size);
    await expect(page.locator('#hub-more')).toBeHidden();
    await page.locator('#hub-clear-filter').click();
    await expect(page.locator(cards)).toHaveCount(24);
  });

  test('upcoming cases come first once asked for, and go away again', async ({ page }) => {
    await page.goto('/cases/');
    test.skip(!(await page.locator('#hub-show-upcoming').isVisible()), 'Nothing upcoming in the manifest');
    await page.locator('#hub-show-upcoming').click();
    await expect(page.locator(cards).first()).not.toHaveAttribute('data-status', 'live');
    await page.locator('#hub-show-upcoming').click();
    await expect(page.locator(cards).first()).toHaveAttribute('data-status', 'live');
    await expect(page.locator(cards)).toHaveCount(24);
  });

  test('lists every case without JavaScript', async ({ browser }) => {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    await page.goto('/cases/');
    await expect(page.locator(cards)).toHaveCount(await page.locator('#hub-grid > li').count());
    await expect(page.locator('#hub-more')).toBeHidden();
    await page.context().close();
  });
});

test('shared controls are styled on pages that do not load the hub styles', async ({ page }) => {
  await page.goto('/book/cards/');
  await expect(page.locator('#cards-part')).toHaveCSS('appearance', 'none');
  await page.goto('/key-prop-identity/');
  await expect(page.locator('#case-story-btn')).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
});

test('"New" marks a case that went live alone in the last 14 days, not a launch batch', async ({ page }) => {
  const day = 24 * 60 * 60 * 1000;
  await page.goto('/cases/');
  const times = await page.locator('#hub-grid > li[data-status="live"][data-published-at]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.publishedAt!));
  const count = (t: string) => times.filter((x) => x === t).length;
  const batch = times.reduce((a, b) => (count(b) > count(a) ? b : a));
  const latest = times.filter((t) => count(t) === 1).sort().at(-1)!;
  expect(count(batch), 'the built hub has a launch batch to test with').toBeGreaterThan(3);
  const badge = (t: string) => page.locator(`#hub-grid > li[data-published-at="${t}"] .case-card__badge--new`);

  await page.clock.setFixedTime(new Date(Date.parse(batch) + day));
  await page.goto('/cases/');
  await expect(badge(batch)).toHaveCount(0);

  await page.clock.setFixedTime(new Date(Date.parse(latest) + day));
  await page.goto('/cases/');
  await expect(badge(latest)).toHaveCount(1);
});

test('badges on case cards pass contrast', async ({ page }) => {
  await page.goto('/cases/');
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const bad = await page.evaluate(async () => {
    const r = await (window as any).axe.run('#hub-grid li:nth-child(-n+30) .case-card__meta', { runOnly: ['color-contrast'] });
    return r.violations.flatMap((v: any) => v.nodes.map((n: any) => n.html));
  });
  expect(bad).toEqual([]);
});

for (const k of [4, 7]) {
  test(`the home bench does not move the page when its demo script is slow (demo ${k})`, async ({ page, context }) => {
    await page.setViewportSize({ width: 412, height: 823 });
    await context.addInitScript((k) => {
      Math.random = () => (k + 0.5) / 8;
      (window as any).__shift = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries() as any) if (!e.hadRecentInput) (window as any).__shift += e.value; }).observe({ type: 'layout-shift', buffered: true });
    }, k);
    await context.route(/\/assets\/js\/(demo-loader|demos\/)/, (r) => setTimeout(() => r.continue(), 1000));
    await page.goto('/');
    await expect(page.locator('[data-bench-slot] .case-demo__interactive')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).__shift)).toBeLessThan(0.01);
  });
}

test.describe('home', () => {
  test('shows twelve symptoms that open their case, searches what you paste, and a track tile opens its reading path', async ({ page }) => {
    await page.goto('/');
    const rows = page.locator('[data-symptoms] > li');
    await expect(rows.filter({ visible: true })).toHaveCount(12);
    await expect(rows.first().locator('a')).toHaveAttribute('href', /^\/[a-z0-9-]+\/$/);
    await page.getByLabel('Paste an error or say what you see').fill('ResizeObserver loop');
    await page.getByRole('button', { name: 'Find the case' }).click();
    await expect(page).toHaveURL(/\/search\/\?q=ResizeObserver\+loop/);
    await page.goto('/');
    await page.getByRole('link', { name: /^React \d+ cases$/ }).click();
    await expect(page).toHaveURL(/\/tracks\/react\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('React');
  });
});
