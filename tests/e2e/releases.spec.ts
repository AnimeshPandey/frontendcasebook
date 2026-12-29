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

async function stub(page: Page, reply: (url: URL) => { status?: number; items?: object[]; total?: number }) {
  await page.route('https://api.github.com/**', (route) => {
    const r = reply(new URL(route.request().url()));
    return route.fulfill({ status: r.status || 200, headers: { 'access-control-allow-origin': '*' }, json: { total_count: r.total ?? r.items?.length ?? 0, items: r.items || [] } });
  });
}

test('lists merged changes, shows titles as text, and fits a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  await stub(page, () => ({ items: [item(1, '<img src=x onerror=alert(1)>'), item(2, `${'a'.repeat(120)} ${'long words '.repeat(12)} 🎉 नमस्ते`)] }));
  await page.goto('/releases/');
  await expect(page.getByRole('link', { name: '<img src=x onerror=alert(1)>' })).toBeVisible();
  await expect(page.locator('[data-list] img')).toHaveCount(0);
  await expect(page.locator('[data-status]')).toHaveText('2 of 2 merged changes');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('loads older changes and narrows to one project', async ({ page }) => {
  await stub(page, (url) => {
    if (url.searchParams.get('q')!.includes('frontendcasebook/casebook-plugins') && !url.searchParams.get('q')!.includes('AnimeshPandey/scenes')) return { items: [item(9, 'Plugin change', 'frontendcasebook/casebook-plugins')] };
    return url.searchParams.get('page') === '1' ? { items: [item(1, 'Newest change')], total: 150 } : { items: [item(200, 'Older change')], total: 150 };
  });
  await page.goto('/releases/');
  await page.getByRole('button', { name: 'Show older' }).click();
  await expect(page.getByRole('link', { name: 'Older change' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Newest change' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show older' })).toBeHidden();
  await page.getByLabel('Project').selectOption('frontendcasebook/casebook-plugins');
  await expect(page.locator('[data-status]')).toHaveText('1 of 1 merged changes');
  await expect(page.getByRole('link', { name: 'Newest change' })).toHaveCount(0);
});

test('says when GitHub is limiting requests and recovers', async ({ page }) => {
  let limited = true;
  await stub(page, () => (limited ? { status: 403 } : { items: [item(1, 'Back again')] }));
  await page.goto('/releases/');
  await expect(page.locator('[data-status]')).toHaveText('GitHub is limiting requests from your network. Try again in a minute.');
  limited = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: 'Back again' })).toBeVisible();
});

test('is hidden from search engines and the site map', async ({ page, request }) => {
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
  await stub(page, () => ({ items: [item(1, 'Change after'), item(72, 'Change before')] }));
  await page.goto('/');
  const note = page.getByRole('complementary', { name: 'What is new' });
  await expect(note).toContainText('2 new since you last looked');
  await note.getByRole('link', { name: /Release notes/ }).click();
  await expect(page.locator('li.is-new')).toContainText('Change after');
  await expect(page.locator('li.is-new')).toHaveCount(1);
  await expect(page.locator('[data-status]')).toHaveText('2 of 2 merged changes, 1 new since you last looked');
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

test('a long day folds, and nothing shows without a list', async ({ page }) => {
  await stub(page, () => ({ items: Array.from({ length: 30 }, (_, i) => ({ ...item(i + 1, `Change ${i + 1}`), pull_request: { merged_at: `2026-12-28T12:${String(59 - i).padStart(2, '0')}:00Z` } })) }));
  await page.goto('/releases/');
  await expect(page.getByText('22 more from this day')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Change 30' })).toBeHidden();
  await page.getByText('22 more from this day').click();
  await expect(page.getByRole('link', { name: 'Change 30' })).toBeVisible();
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-news]')).toBeHidden();
});

for (const theme of ['light', 'dark']) {
  test(`the note and the release notes pass axe in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await feed(page, changes([1], ['Add the newest thing']));
    await stub(page, () => ({ items: [item(1, 'Add a thing')] }));
    await page.goto('/');
    await expect(page.locator('[data-news]')).toBeVisible();
    await page.waitForTimeout(800);
    expect(await violations(page, '[data-news]')).toEqual([]);
    await page.goto('/releases/');
    await expect(page.getByRole('link', { name: 'Add a thing' })).toBeVisible();
    expect(await violations(page, 'main')).toEqual([]);
  });
}
