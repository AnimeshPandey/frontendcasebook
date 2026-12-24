import fs from 'fs';
import path from 'path';
import { test, expect, type Page } from '@playwright/test';

const SLUG = 'key-prop-identity';
const CASE = `https://frontendcasebook.com/${SLUG}/`;

async function copyCode(page: Page, slug: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(`/${slug}/`);
  await page.getByRole('button', { name: 'Copy embed code' }).click();
  await expect(page.locator('.case-embed [role="status"]')).toHaveText('Copied. Paste it into your page.');
  return page.evaluate(() => navigator.clipboard.readText());
}

test.describe('embeds', () => {
  test('the embed page shows the demo, links back to the case and stays out of search', async ({ page, request }) => {
    await page.goto(`/embed/${SLUG}/`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', CASE);
    const back = page.getByRole('link', { name: 'Keys Are Identity, Not Index, a case from The Frontend Casebook' });
    await expect(back).toBeVisible();
    await expect(back).toHaveAttribute('href', CASE);
    await expect(back).toHaveAttribute('target', '_blank');
    await expect(page.locator('.case-demo__interactive')).toBeVisible();
    const broken = page.locator('[data-demo-state="broken"]');
    await broken.click();
    await expect(broken).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.platform-header--casebook, footer, #casey-dock')).toHaveCount(0);
    expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/embed/');
  });

  test('a case page copies an iframe of its embed page', async ({ page }) => {
    const code = await copyCode(page, SLUG);
    expect(code).toMatch(/^<iframe src="https:\/\/frontendcasebook\.com\/embed\/key-prop-identity\/" title="Keys Are Identity, Not Index, a demo from The Frontend Casebook" width="100%" height="\d+" style="border:0" loading="lazy"><\/iframe>$/);
  });

  test('when the clipboard is blocked, the code is shown selected to copy by hand', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) } });
    });
    await page.goto(`/${SLUG}/`);
    await page.getByRole('button', { name: 'Copy embed code' }).click();
    const box = page.getByRole('textbox', { name: 'Embed code' });
    await expect(box).toBeFocused();
    await expect(box).toHaveValue(/^<iframe src="https:\/\/frontendcasebook\.com\/embed\/key-prop-identity\/"/);
    expect(await box.evaluate((t: HTMLTextAreaElement) => t.selectionEnd - t.selectionStart)).toBe((await box.inputValue()).length);
  });

  // The tallest demo, and the longest title.
  for (const slug of [SLUG, 'tool-schema-validation-zod', 'design-system-major-version']) {
    for (const width of [320, 375, 768]) {
      test(`framed on another page at ${width}px, ${slug} runs and needs no scrolling inside`, async ({ page, baseURL }) => {
        const code = await copyCode(page, slug);
        await page.setViewportSize({ width, height: 900 });
        // A served page, not a mocked one: Chrome blocks a "public" page from framing loopback.
        const name = `zz-embed-host-${slug}-${width}`;
        const dir = path.resolve(process.env.DEPLOY_DIR || '_site', name);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><title>A post</title><main style="margin:0 8px">${code.replace('https://frontendcasebook.com', baseURL!.replace(/\/$/, ''))}</main>`);
        try {
          await page.goto(`${baseURL!.replace('127.0.0.1', 'localhost')}/${name}/`);
          const frame = page.frameLocator('iframe');
          await expect(frame.locator('.case-demo__interactive')).toBeVisible();
          await expect(frame.getByRole('link', { name: /./ }).last()).toBeVisible();
          const fit = await frame.locator('html').evaluate((h) => ({ need: h.scrollHeight, have: innerHeight }));
          expect(fit.need).toBeLessThanOrEqual(fit.have);
        } finally {
          fs.rmSync(dir, { recursive: true, force: true });
        }
      });
    }
  }
});
