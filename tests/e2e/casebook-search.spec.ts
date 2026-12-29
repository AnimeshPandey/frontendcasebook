import { test, expect } from '@playwright/test';
import { resetCasebookStorage } from './helpers';
import manifest from '../../src/_data/manifest.json' assert { type: 'json' };

// The case furthest from going live, so the hourly publish can't flip it mid-run.
const planned = manifest.cases.filter((c) => c.status === 'scheduled')
  .sort((x, y) => String(y.scheduledPublishAt ?? '9999').localeCompare(String(x.scheduledPublishAt ?? '9999')))[0];

test.describe('Casebook search', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('header trigger links to the search page from the hub', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('link', { name: 'Search or paste an error' });
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute('href', /\/search\/?/);
  });

  test('typing a query shows matching results with a live count', async ({ page }) => {
    await page.goto('/search/');
    await page.fill('#casebook-search-input', 'flex');
    await expect(page.locator('#casebook-search-count')).toContainText('result');
    const resultCount = await page.locator('.casebook-search__result-title').count();
    expect(resultCount).toBeGreaterThan(0);
  });

  test('cases with no page yet render as non-clickable "planned" results, not dead links', async ({ page }) => {
    test.skip(!planned, 'every case is live');
    await page.goto('/search/');
    await page.fill('#casebook-search-input', planned.title);
    const result = page.locator('.casebook-search__result--planned', { hasText: planned.title });
    await expect(result).toHaveCount(1);
    await expect(result.locator('a')).toHaveCount(0);
  });

  test('live cases render as real links that resolve', async ({ page }) => {
    await page.goto('/search/');
    await page.fill('#casebook-search-input', 'identity, not index');
    const link = page.locator('a.casebook-search__result').first();
    await expect(link).toBeVisible();
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^\/[a-z0-9-]+\/$/);
    const res = await page.request.get(href!);
    expect(res.status()).toBe(200);
  });

  test('nonsense query shows the empty state', async ({ page }) => {
    await page.goto('/search/');
    await page.fill('#casebook-search-input', 'zzznonexistentqueryzzz');
    await expect(page.locator('#casebook-search-empty')).toBeVisible();
  });

  test('blank query shows neither results nor the empty state', async ({ page }) => {
    await page.goto('/search/');
    await page.fill('#casebook-search-input', 'test');
    await page.fill('#casebook-search-input', '');
    await expect(page.locator('#casebook-search-empty')).toBeHidden();
    await expect(page.locator('.casebook-search__result-title')).toHaveCount(0);
  });

  test('?q= deep link pre-fills the input and runs the search', async ({ page }) => {
    await page.goto('/search/?q=flexbox');
    await expect(page.locator('#casebook-search-input')).toHaveValue('flexbox');
    await expect(page.locator('.casebook-search__result-title').first()).toBeVisible();
  });

  test('Casey shows an idle suggestion before typing, hides it once a query is active, and it reappears after clearing', async ({ page }) => {
    await page.goto('/search/');
    const bubble = page.locator('#search-casey-bubble');
    await expect(bubble.locator('.casey-about-bubble__text')).toBeVisible();

    await page.fill('#casebook-search-input', 'flexbox');
    await expect(bubble).toBeHidden();

    await page.fill('#casebook-search-input', '');
    await expect(bubble.locator('.casey-about-bubble__text')).toBeVisible();
  });

  test('Casey shows a track-affinity suggestion grounded in real progress instead of the generic idle line', async ({ page }) => {
    await page.goto('/search/');
    const live = JSON.parse(await page.locator('#search-live-cases').innerText());
    const byTrack: Record<string, string[]> = {};
    for (const c of live) (byTrack[c.track] ||= []).push(c.slug);
    const track = Object.keys(byTrack).find((t) => byTrack[t].length >= 2)!;
    const twoSlugs = byTrack[track].slice(0, 2);

    await page.evaluate((slugs) => {
      const caseProgress: Record<string, { completedAt: string }> = {};
      slugs.forEach((s: string) => (caseProgress[s] = { completedAt: new Date().toISOString() }));
      localStorage.setItem(
        'casebook-companion-v1',
        JSON.stringify({
          v: 1, tone: 'junior', visitedHub: true,
          casesStarted: [], casesCompleted: slugs,
          libraryOpened: false, lastSlug: null,
          lastVisitAt: new Date().toISOString(), previousVisitAt: new Date().toISOString(),
          milestones: [], dismissedTips: [], caseyIntensity: 'full',
          caseProgress, confettiSeenSlugs: [],
        })
      );
    }, twoSlugs);
    await page.reload({ waitUntil: 'networkidle' });

    const text = await page.locator('#search-casey-bubble .casey-about-bubble__text').innerText();
    const trackLabel = track.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    expect(text).toContain(trackLabel);
  });

  test('the zero-results message is dynamic and includes the actual query', async ({ page }) => {
    await page.goto('/search/');
    await page.fill('#casebook-search-input', 'zzznonexistentqueryzzz');
    await expect(page.locator('#casebook-search-empty')).toBeVisible();
    await expect(page.locator('#casebook-search-empty .hub-empty__msg')).toContainText('zzznonexistentqueryzzz');
  });

  test('a pasted error gets one answer, with the matching line and a way to see it break', async ({ page }) => {
    await page.goto('/search/');
    await page.fill('#casebook-search-input', 'ResizeObserver loop completed with undelivered notifications');
    const best = page.locator('.casebook-search__answer');
    await expect(best.locator('a.casebook-search__result')).toHaveAttribute('href', '/resize-observer-loop/');
    await expect(best.locator('mark').first()).toBeVisible();
    await expect(best.getByRole('link', { name: 'See it break' })).toHaveAttribute('href', '/resize-observer-loop/#demo');
    await expect(page.locator('#casebook-search-help')).toBeHidden();
    await best.getByRole('link', { name: 'See it break' }).click();
    await expect(page.locator('#demo')).toBeVisible();
  });

  test('the home box answers too: what is wrong, the demo and the case', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').first().pressSequentially('ResizeObserver loop completed with undelivered notifications');
    const best = page.locator('.casebook-search__answer');
    await expect(best.locator('.casebook-search__why')).toContainText(/\w+ \w+ \w+/);
    await expect(best.getByRole('link', { name: 'See it break' })).toHaveAttribute('href', '/resize-observer-loop/#demo');
    await expect(best.getByRole('link', { name: 'Open the case' })).toHaveAttribute('href', '/resize-observer-loop/');
  });

  test('a vague query is labelled a guess and offers ways to narrow it', async ({ page }) => {
    await page.goto('/search/');
    await page.fill('#casebook-search-input', 'my sandwich is cold in the morning');
    await expect(page.locator('#casebook-search-count')).toContainText('No clear match');
    await expect(page.getByRole('heading', { name: 'Closest guesses' })).toBeVisible();
    await page.getByRole('button', { name: 'Scrolling' }).click();
    await expect(page.locator('#casebook-search-input')).toHaveValue('scroll');
    await expect(page.locator('#casebook-search-count')).toContainText('result');
  });

  test('the keyboard walks the results and Escape clears them', async ({ page }) => {
    await page.goto('/search/?q=scroll+jank');
    const results = page.locator('#casebook-search-results a.casebook-search__result');
    await expect(results.first()).toBeVisible();
    await page.locator('#casebook-search-input').focus();
    await page.keyboard.press('ArrowDown');
    await expect(results.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(results.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#casebook-search-input')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#casebook-search-input')).toHaveValue('');
    await expect(results).toHaveCount(0);
  });

  test('a pasted stack trace is offered to the stack tool and stays out of the address', async ({ page }) => {
    await page.goto('/search/');
    await page.locator('#casebook-search-input').evaluate((input) => {
      const data = new DataTransfer();
      data.setData('text', 'TypeError: x is not a function\n    at save (https://a.example/app.js:1:200)\n    at run (https://a.example/app.js:2:30)');
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
      (input as HTMLInputElement).value = data.getData('text').replace(/\n/g, ' ');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.locator('#casebook-search-paste')).toContainText('a stack trace');
    expect(new URL(page.url()).search).toBe('');
  });

  test('nothing is wider than a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const q of ['scroll', 'a'.repeat(400), 'ResizeObserver loop completed with undelivered notifications']) {
      await page.goto(`/search/?q=${encodeURIComponent(q)}`);
      await expect(page.locator('#casebook-search-count')).not.toBeEmpty();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('Search from anywhere', () => {
  test('the home box lists results as you type and the arrows reach them', async ({ page }) => {
    await page.goto('/');
    const input = page.getByRole('searchbox', { name: 'Paste an error or say what you see' });
    await input.fill('ResizeObserver loop');
    const results = page.locator('[data-live-results] a.casebook-search__result');
    await expect(results.first()).toHaveAttribute('href', '/resize-observer-loop/');
    await input.press('ArrowDown');
    await expect(results.first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(input).toHaveValue('');
    await expect(results).toHaveCount(0);
  });

  test('the home box also offers a challenge named by the words', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox', { name: 'Paste an error or say what you see' }).fill('departure board');
    await expect(page.locator('a.casebook-search__result[href="/challenges/departure-board/"]')).toBeVisible();
  });

  test('Ctrl K opens a search dialog on any page, and Escape closes it', async ({ page }) => {
    await page.goto('/about/');
    await page.keyboard.press('ControlOrMeta+k');
    const dialog = page.getByRole('dialog', { name: 'Search' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('searchbox').fill('hydration mismatch');
    await expect(dialog.locator('a.casebook-search__result').first()).toBeVisible();
    await dialog.getByRole('searchbox').fill('');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('the errors page filters its list and guesses when no message matches', async ({ page }) => {
    await page.goto('/errors/');
    const rows = page.locator('.errors__track + .checked__list .checked__row:visible');
    await expect(page.getByLabel('Filter the list by what you see')).toBeVisible();
    const all = await rows.count();
    await page.getByLabel('Filter the list by what you see').fill('scroll');
    await expect(page.locator('[data-filter-status]')).toContainText('shown');
    expect(await rows.count()).toBeLessThan(all);
    await page.getByLabel(/Paste the message/).fill('the page scrolls behind my popup');
    await page.getByRole('button', { name: 'Find the case' }).click();
    await expect(page.locator('[data-tool="errors"] [data-status]')).toContainText('guess');
  });
});
