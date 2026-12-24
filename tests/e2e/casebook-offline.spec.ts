import fs from 'fs';
import path from 'path';
import { test, expect, type Page } from '@playwright/test';

const SLUG = '/key-prop-identity/';
const saved = (page: Page, path: string) => page.evaluate(async (p) => !!(await (await caches.open('casebook-pages-v1')).match(location.origin + p)), path);
const asReader = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));

async function readOnce(page: Page) {
  await asReader(page);
  await page.goto(SLUG);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => saved(page, SLUG)).toBe(true);
}

test.describe('offline reading', () => {
  test('an automated browser gets no worker, so checks and route mocks see every request', async ({ page }) => {
    await page.goto(SLUG, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  });

  test('a page read once opens offline, and an unread one says it is not saved', async ({ page, context }) => {
    await readOnce(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('h1').first()).not.toHaveText(/offline/i);
    await page.goto('/hydration-two-trees/');
    await expect(page.locator('h1')).toHaveText("You're offline");
  });

  test('a new worker takes over, keeps the saved pages and drops old caches', async ({ page }) => {
    await readOnce(page);
    await page.evaluate(() => caches.open('casebook-old-schema').then((c) => c.put('/x', new Response('x'))));
    const url = await page.evaluate(async () => {
      const changed = new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
      await navigator.serviceWorker.register('/sw.js?next=1');
      await changed;
      return navigator.serviceWorker.controller!.scriptURL;
    });
    expect(url).toMatch(/sw\.js\?next=1$/);
    expect(await saved(page, SLUG)).toBe(true);
    await expect.poll(() => page.evaluate(() => caches.has('casebook-old-schema'))).toBe(false);
  });

  test('a new deploy shows on the next online load, and offline then keeps the new page', async ({ page, context }) => {
    const dir = path.resolve(process.env.DEPLOY_DIR || '_site', 'zz-deploy-probe');
    const deploy = (v: string) => fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><title>${v}</title><h1>${v}</h1>`);
    fs.mkdirSync(dir, { recursive: true });
    try {
      deploy('First deploy');
      await readOnce(page);
      await page.goto('/zz-deploy-probe/');
      await expect(page.locator('h1')).toHaveText('First deploy');
      expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
      deploy('Second deploy');
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Second deploy');
      await context.setOffline(true);
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Second deploy');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('turning it off in Casey settings removes the worker and the saved pages', async ({ page }) => {
    await readOnce(page);
    await page.locator('#casebook-prefs-btn').click();
    const sw = page.locator('#casebook-prefs-menu [data-casebook-pref="offline"]');
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([]);
  });
});
