import { readFileSync } from 'fs';
import { test, expect, type Page } from '@playwright/test';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const violations = async (page: Page, within: string) => {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async (s) => (await (window as any).axe.run(s, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }))
    .violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`), within);
};

const item = (number: number, title: string, repo = 'AnimeshPandey/frontendcasebook') => ({
  repository_url: `https://api.github.com/repos/${repo}`,
  html_url: `https://github.com/${repo}/pull/${number}`,
  number,
  title,
  pull_request: { merged_at: new Date(Date.UTC(2026, 11, 28) - number * 36e5).toISOString() },
});

const builtLog = (page: Page, items: object[]) => page.route('**/releases/log.json', (route) => route.fulfill({ json: { items } }));
const built = (number: number, title: string, more: object = {}) => ({
  at: new Date(Date.UTC(2026, 11, 28) - number * 36e5).toISOString(),
  project: 'frontendcasebook',
  kind: 'new',
  number,
  title,
  url: `https://github.com/AnimeshPandey/frontendcasebook/pull/${number}`,
  pages: [],
  ...more,
});

async function stub(page: Page, reply: (url: URL) => { status?: number; items?: object[]; total?: number }) {
  await page.route('https://api.github.com/**', (route) => {
    const r = reply(new URL(route.request().url()));
    return route.fulfill({ status: r.status || 200, headers: { 'access-control-allow-origin': '*' }, json: { total_count: r.total ?? r.items?.length ?? 0, items: r.items || [] } });
  });
}

test('leads with the page that shipped, shows titles as text, and fits a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  await builtLog(page, [built(1, 'Add a case about labels', { pages: [{ url: '/about/', title: 'The labels', type: 'Case' }] })]);
  await stub(page, () => ({ items: [item(2, 'Fix <img src=x onerror=alert(1)>'), item(3, `Add ${'a'.repeat(120)} ${'long words '.repeat(12)} 🎉 नमस्ते`)] }));
  await page.goto('/releases/');
  await expect(page.getByRole('link', { name: 'The labels' })).toHaveAttribute('href', '/about/');
  await expect(page.getByText('Add a case about labels')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Fix <img src=x onerror=alert(1)>' })).toBeVisible();
  await expect(page.locator('[data-list] img')).toHaveCount(0);
  await expect(page.locator('[data-status]')).toContainText('3 changes since');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('turns kinds on and off, and folds the work behind the scenes', async ({ page }) => {
  await builtLog(page, []);
  await stub(page, () => ({ items: [item(1, 'Add a thing'), item(2, 'Fix a thing'), item(3, 'CI: shard the tests')] }));
  await page.goto('/releases/');
  const kinds = page.getByRole('group', { name: 'Show' });
  await expect(kinds.getByRole('button', { name: 'New 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'CI: shard the tests' })).toBeHidden();
  await page.getByText('1 change behind the scenes').click();
  await expect(page.getByRole('link', { name: 'CI: shard the tests' })).toBeVisible();
  await kinds.getByRole('button', { name: 'New 1' }).click();
  await expect(page.getByRole('link', { name: 'Add a thing' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Fix a thing' })).toBeVisible();
  await kinds.getByRole('button', { name: 'Behind the scenes 1' }).press('Enter');
  await expect(page.getByRole('link', { name: 'CI: shard the tests' })).toBeVisible();
});

test('finds a change by its words or by the page it added', async ({ page }) => {
  await builtLog(page, [built(1, 'Add a case on tagging', { pages: [{ url: '/about/', title: 'Wrong tickets', type: 'Case' }] })]);
  await stub(page, () => ({ items: [item(2, 'Fix the drill filter'), { ...item(90, 'Add an old thing'), pull_request: { merged_at: '2026-11-01T10:00:00Z' } }] }));
  await page.goto('/releases/');
  await expect(page.getByRole('link', { name: 'Wrong tickets' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Find' }).fill('wrong TICKETS');
  await expect(page.locator('[data-status]')).toContainText('1 match since');
  await expect(page.getByRole('link', { name: 'Fix the drill filter' })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Find' }).fill('old thing');
  await expect(page.getByRole('link', { name: 'Add an old thing' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Find' }).fill('nothing like this');
  await expect(page.locator('[data-status]')).toHaveText('No change matches that.');
});

test('shows a few days, then older ones, and narrows to one project', async ({ page }) => {
  const on = (day: number, number: number, title: string, repo?: string) => ({ ...item(number, title, repo), pull_request: { merged_at: `2026-12-${day}T12:00:00Z` } });
  await builtLog(page, []);
  await stub(page, (url) => {
    const q = url.searchParams.get('q')!;
    if (q.includes('frontendcasebook/casebook-plugins') && !q.includes('AnimeshPandey/scenes')) return { items: [on(20, 9, 'Add a plugin', 'frontendcasebook/casebook-plugins')] };
    return url.searchParams.get('page') === '1' ? { items: [28, 27, 26, 25].map((d) => on(d, d, `Add day ${d}`)), total: 150 } : { items: [on(10, 10, 'Add day 10')], total: 150 };
  });
  await page.goto('/releases/');
  await expect(page.locator('.rel-day')).toHaveCount(3);
  await page.getByRole('button', { name: 'Show older' }).click();
  await expect(page.getByRole('link', { name: 'Add day 10' })).toBeVisible();
  await page.getByLabel('Project').selectOption({ label: 'Plugins' });
  await expect(page.getByRole('link', { name: 'Add a plugin' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add day 28' })).toHaveCount(0);
});

test('keeps the Casebook list when GitHub is limiting requests, and recovers', async ({ page }) => {
  let limited = true;
  await builtLog(page, [built(1, 'Add a built thing')]);
  await stub(page, () => (limited ? { status: 403 } : { items: [item(2, 'Add from GitHub')] }));
  await page.goto('/releases/');
  await expect(page.locator('[data-status]')).toContainText('GitHub is limiting requests from your network');
  await expect(page.getByRole('link', { name: 'Add a built thing' })).toBeVisible();
  limited = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: 'Add from GitHub' })).toBeVisible();
  await expect(page.locator('[data-status]')).not.toContainText('limiting');
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('lists the last days of new and fixed things, with links to them', async ({ page }) => {
    await page.goto('/releases/');
    await expect(page.locator('[data-list] .rel-day').first()).toBeVisible();
    await expect(page.locator('[data-list] .rel-title').first()).toBeVisible();
    await expect(page.locator('[data-tools]')).toBeHidden();
  });
});

test('is hidden from search engines and the site map', async ({ page, request }) => {
  await builtLog(page, []);
  await stub(page, () => ({ items: [] }));
  await page.goto('/releases/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('[data-status]')).toHaveText('Nothing has been merged here yet.');
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/releases/');
});

const changes = (hoursAgo: number[], titles: string[]) => ({
  items: titles.map((title, i) => ({ title, at: new Date(Date.now() - hoursAgo[i] * 36e5).toISOString() })),
});
const feed = (page: Page, body: object) => page.route('**/releases/latest.json', (route) => route.fulfill({ json: body }));

test('the footer button opens the release notes', async ({ page }) => {
  await stub(page, () => ({ items: [item(1, 'Add a thing')] }));
  await page.goto('/about/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Release notes' }).click();
  await expect(page).toHaveURL(/\/releases\/$/);
});

test('the home page tells a new visitor what just shipped, once dismissed for good', async ({ page }) => {
  await feed(page, changes([1, 2], ['Add the newest thing', 'Add an older thing']));
  await page.goto('/');
  const note = page.getByRole('complementary', { name: 'What is new' });
  await expect(note).toContainText('Just shipped');
  await expect(note).toContainText('Add the newest thing');
  await note.getByRole('button', { name: 'Dismiss' }).click();
  await expect(note).toBeHidden();
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(note).toBeHidden();
});

test('a returning visitor sees how much is new, and the notes mark it', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('casebook-releases-seen')) localStorage.setItem('casebook-releases-seen', '2026-12-27T00:00:00Z'); });
  await feed(page, changes([1, 2], ['Add the newest thing', 'Add an older thing']));
  await builtLog(page, []);
  await stub(page, () => ({ items: [item(1, 'Change after'), item(72, 'Change before')] }));
  await page.goto('/');
  const note = page.getByRole('complementary', { name: 'What is new' });
  await expect(note).toContainText('2 new since you last looked');
  await note.getByRole('link', { name: /Release notes/ }).click();
  await expect(page.locator('li.is-new')).toContainText('Change after');
  await expect(page.locator('li.is-new')).toHaveCount(1);
  await expect(page.locator('[data-status]')).toContainText('2 changes since');
  await expect(page.locator('[data-status]')).toContainText('1 new since you last looked');
});

test('on a screen too short for the note, only the dot shows', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 190 });
  await feed(page, changes([1], ['Add the newest thing']));
  await page.addInitScript(() => localStorage.setItem('casebook-releases-seen', '2020-01-01T00:00:00Z'));
  await page.goto('/');
  await expect(page.locator('[data-ships]')).toHaveClass(/has-news/);
  await page.waitForTimeout(1600);
  await expect(page.locator('[data-news]')).toBeHidden();
});

for (const width of [280, 375, 1440]) {
  test(`the note fits at ${width} px with a long title and leaves back to top clear`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await feed(page, changes([1], [`${'a'.repeat(120)} ${'long words '.repeat(12)} 🎉 नमस्ते <img src=x>`]));
    await page.goto('/');
    const note = page.locator('[data-news]');
    await expect(note).toBeVisible();
    await expect(note.locator('img[src="x"]')).toHaveCount(0);
    await page.waitForTimeout(600);
    const box = (await note.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width - 60);
    expect(box.height).toBeLessThanOrEqual(190);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect.poll(async () => {
      const last = (await page.locator('.case-format-credit').boundingBox())!;
      return (await note.boundingBox())!.y - last.y - last.height;
    }).toBeGreaterThanOrEqual(0);
  });
}

test('the home page says nothing without a list', async ({ page }) => {
  await feed(page, changes([], []));
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-news]')).toBeHidden();
});

for (const theme of ['light', 'dark']) {
  test(`the note and the release notes pass axe in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await feed(page, changes([1], ['Add the newest thing']));
    await builtLog(page, [built(1, 'Add a case', { pages: [{ url: '/about/', title: 'A case', type: 'Case' }] })]);
    await stub(page, () => ({ items: [item(2, 'Add a thing'), item(3, 'Fix a thing'), item(4, 'CI: x')] }));
    await page.goto('/');
    await expect(page.locator('[data-news]')).toBeVisible();
    await page.waitForTimeout(800);
    expect(await violations(page, '[data-news]')).toEqual([]);
    await page.goto('/releases/');
    await expect(page.getByRole('link', { name: 'Add a thing' })).toBeVisible();
    expect(await violations(page, 'main')).toEqual([]);
  });
}
