import { test, expect, type Page } from '@playwright/test';

const KIT = /\/assets\/css\/demo-kit\.css/;

// Records whether demo-kit.css was applied when the demo first became visible.
async function watchReveal(page: Page) {
  await page.addInitScript(() => {
    new MutationObserver((_, obs) => {
      const box = document.querySelector('.case-demo__interactive');
      if (!box || box.hasAttribute('hidden')) return;
      (window as any).__kitAtReveal = [...document.styleSheets].some((s) => /\/assets\/css\/demo-kit\.css/.test(s.href || ''));
      obs.disconnect();
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  });
}

async function expectStyledDemo(page: Page) {
  await expect(page.locator('.case-demo__interactive')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__kitAtReveal)).toBe(true);
  const btn = page.locator('.case-demo__viewport .dk-btn').first();
  await expect(btn).toHaveCSS('min-height', '48px');
  await expect(btn).toHaveCSS('border-top-width', '2px');
}

test.describe('demo kit stylesheet', () => {
  test('the shared bundle carries no demo utilities', async ({ request }) => {
    const css = await (await request.get('/assets/css/casebook-bundle.css')).text();
    expect(css).not.toContain('.dk-btn');
  });

  test('a case page shows its demo only once demo-kit.css applies', async ({ page }) => {
    await watchReveal(page);
    await page.route(KIT, async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
    await page.goto('/aspect-ratio-media/');
    await expectStyledDemo(page);
  });

  test('the demo still runs when demo-kit.css fails to load', async ({ page }) => {
    await page.route(KIT, (r) => r.abort());
    await page.goto('/aspect-ratio-media/');
    await expect(page.locator('.case-demo__viewport .dk-btn').first()).toBeVisible();
  });

  test('an embedded demo loads it too', async ({ page }) => {
    await watchReveal(page);
    await page.goto('/embed/aspect-ratio-media/');
    await expectStyledDemo(page);
  });

  test('a page without a demo does not fetch it', async ({ page }) => {
    const hits: string[] = [];
    page.on('request', (r) => { if (KIT.test(r.url())) hits.push(r.url()); });
    await page.goto('/tools/');
    await page.waitForLoadState('networkidle');
    expect(hits).toEqual([]);
  });
});
