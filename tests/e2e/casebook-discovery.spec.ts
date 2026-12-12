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
