import { test, expect } from '@playwright/test';
import liveSlugs from '../fixtures/live-slugs.json' assert { type: 'json' };

const ENTITY = /&(#x?[0-9a-f]+|[a-z]+);/i;

test.describe('Casebook agent and search discovery', () => {
  test('llms.txt lists each live case on its own line, with no HTML entities', async ({ request }) => {
    const body = await (await request.get('/llms.txt')).text();
    for (const slug of liveSlugs) expect(body).toMatch(new RegExp(`^- \\[.+\\]\\(https://frontendcasebook\\.com/${slug}/\\)`, 'm'));
    expect(body).not.toMatch(ENTITY);
  });

  test('llms-full.txt carries every live case as Markdown', async ({ request }) => {
    const res = await request.get('/llms-full.txt');
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    for (const slug of liveSlugs) expect(body).toContain(`URL: https://frontendcasebook.com/${slug}/`);
    const prose = body.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    expect(prose).not.toMatch(ENTITY);
    expect(prose).not.toMatch(/<\/?(p|div|section|h2)\b/);
  });

  test('each live case has a Markdown version linked from its page', async ({ page, request }) => {
    for (const slug of liveSlugs) {
      const md = await request.get(`/${slug}/index.md`);
      expect(md.ok(), slug).toBeTruthy();
      expect(await md.text()).toMatch(/^# .+\n\n> .+\n\nSource: https:\/\/frontendcasebook\.com\//);
    }
    await page.goto(`/${liveSlugs[0]}/`);
    await expect(page.locator('link[rel="alternate"][type="text/markdown"]')).toHaveAttribute('href', `https://frontendcasebook.com/${liveSlugs[0]}/index.md`);
  });

  test('the AI menu copies the Markdown twin and opens assistants with the case URL', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const slug = liveSlugs[0];
    await page.goto(`/${slug}/`);
    const menu = page.locator('.case-ai');
    await menu.locator('summary').click();
    await expect(menu.locator('.case-ai__item')).toHaveCount(5);
    await expect(menu.getByRole('link', { name: 'View as Markdown' })).toHaveAttribute('href', `/${slug}/index.md`);
    for (const name of ['Open in Claude', 'Open in ChatGPT', 'Open in Perplexity']) {
      const href = await menu.getByRole('link', { name: new RegExp(name) }).getAttribute('href');
      expect(decodeURIComponent(href!.split('?q=')[1])).toContain(`https://frontendcasebook.com/${slug}/index.md`);
    }
    await menu.getByRole('button', { name: 'Copy as Markdown' }).click();
    await expect(page.locator('#case-share-confirm')).toHaveText('Markdown copied to clipboard.');
    const md = await page.evaluate(() => navigator.clipboard.readText());
    expect(md).toMatch(/^# /);
    expect(md).toContain('## For AI assistants');
  });

  test('the glossary defines every term, links every live case once, and is in the sitemap and llms.txt', async ({ page, request }) => {
    await page.goto('/glossary/');
    const terms = await page.locator('.glossary-term').count();
    expect(terms).toBeGreaterThan(300);
    expect(await page.locator('.glossary-def').evaluateAll((dds) => dds.filter((d) => d.textContent!.trim().length > 40).length)).toBe(terms);
    expect(await page.locator('.glossary-def a').evaluateAll((as) => as.every((a) => /^\/book\//.test(new URL((a as HTMLAnchorElement).href).pathname) || (a as HTMLAnchorElement).href.startsWith('https://github.com/')))).toBe(true);
    const links = await page.locator('.glossary-src a').evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    expect(links.filter((l) => !l.startsWith('/book/')).sort()).toEqual(liveSlugs.map((s) => `/${s}/`).sort());
    expect(links.filter((l) => l.startsWith('/book/')).length).toBeGreaterThan(150);
    const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').last().textContent() as string);
    expect(ld['@type']).toBe('DefinedTermSet');
    expect(ld.hasDefinedTerm).toHaveLength(terms);
    const ids = await page.locator('[id]').evaluateAll((els) => els.map((e) => e.id));
    expect(ids.length).toBe(new Set(ids).size);
    expect(await (await request.get('/sitemap.xml')).text()).toContain('<loc>https://frontendcasebook.com/glossary/</loc>');
    expect(await (await request.get('/llms.txt')).text()).toContain('https://frontendcasebook.com/glossary/');
  });

  test('deep links land below the header after fonts swap, including case chapters', async ({ page }) => {
    for (const [url, sel] of [[`/${liveSlugs[0]}/#takeaway`, '[data-chapter="takeaway"]']]) {
      await page.goto(url, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.locator(sel).evaluate((e) => { const t = e.getBoundingClientRect().top; return t >= 56 && t < 120; }), { message: url }).toBe(true);
    }
  });

  test('a deep link to the takeaway stays there once the demo has rendered and the case is marked complete', async ({ page }) => {
    const slug = liveSlugs[0];
    await page.route(`**/demos/${slug}.js`, async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.continue(); });
    await page.goto(`/${slug}/#takeaway`, { waitUntil: 'load' });
    await expect(page.locator('#case-continue')).toHaveClass(/case-continue--completed/, { timeout: 10000 });
    await page.waitForTimeout(800);
    const top = await page.locator('[data-chapter="takeaway"]').evaluate((e) => e.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(56);
    expect(top).toBeLessThan(120);
  });

  test('the library index is indexable and in the sitemap; company pages stay out', async ({ page, request }) => {
    await page.goto('/library/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /^index/);
    await page.goto('/companies/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('<loc>https://frontendcasebook.com/library/</loc>');
    expect(sitemap).not.toContain('/companies/');
  });
});
