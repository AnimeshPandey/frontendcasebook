import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { serveApi } from '../helpers/api.mjs';

/* Runs the real API worker over an in-memory database; only the email is faked. */
let api: Awaited<ReturnType<typeof serveApi>>;
test.beforeEach(async ({ baseURL }) => { api = await serveApi(baseURL!); });
test.afterEach(() => api.close());

/** The build ships with sign-in off; this serves pages as they will be with it on. */
async function openSignIn(context: BrowserContext) {
  // Chrome asks before the page may call the API on 127.0.0.1.
  await context.grantPermissions(['local-network-access']);
  // Set before the deferred auth script reads it; routing stalled under load.
  await context.addInitScript((url) => {
    document.addEventListener('readystatechange', () => { document.documentElement.dataset.api = url; }, { once: true });
  }, api.url);
}
async function requestLink(page: Page, email: string) {
  await page.goto('/account/');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send sign-in link' }).click();
  await expect(page.getByRole('status').filter({ hasText: email })).toBeVisible();
  return api.env.mails.at(-1)!.html.match(/href="([^"]+)"/)![1];
}

test.describe('Casebook account, sign-in not open', () => {
  test('says progress is in this browser and offers no form that cannot work', async ({ page }) => {
    await page.goto('/account/');
    await expect(page.getByText('Your progress is saved in this browser.')).toBeVisible();
    await expect(page.locator('#account-closed [data-casebook-account-stats]')).toHaveText('0 cases completed, 0 started');
    await expect(page.getByLabel('Email')).toBeHidden();
    await expect(page.locator('[data-casebook-auth-label]').first()).toHaveText('Account');
  });
});

const PROGRESS = 'casebook-companion-v1';
const progress = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), PROGRESS);
const stored = () => JSON.parse(api.env.DB.raw.prepare('SELECT json FROM progress').get()?.json ?? '{}');
const synced = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/progress') && r.request().method() === 'PUT');

test.describe('Casebook account', () => {
  test.beforeEach(({ context }) => openSignIn(context));

  test('an emailed link signs in, survives a reload, works once and leaves no token in the address', async ({ page, context }) => {
    const link = await requestLink(page, 'reader@casebook.dev');
    await page.goto('/cases/');
    await page.goto(link);
    await expect(page.locator('#account-signed-in-email')).toHaveText('reader@casebook.dev');
    expect(page.url()).not.toContain('token');
    await expect(page.locator('[data-casebook-auth-label]').first()).toHaveText('Account');

    await page.reload();
    await expect(page.locator('#account-signed-in-email')).toHaveText('reader@casebook.dev');
    expect(await page.evaluate(() => document.cookie)).not.toContain('cb_session');

    await context.clearCookies();
    await page.evaluate(() => localStorage.clear());
    await page.goto('/cases/');
    await page.goto(link);
    await expect(page.getByRole('alert').filter({ hasText: 'already used' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
  });

  test('signing out ends the session on the server too', async ({ page }) => {
    await page.goto(await requestLink(page, 'out@casebook.dev'));
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByLabel('Email')).toBeFocused();
    expect(api.env.DB.raw.prepare('SELECT * FROM sessions').all()).toHaveLength(0);
  });

  test('deleting the account removes it, after a confirm', async ({ page }) => {
    await page.goto(await requestLink(page, 'gone@casebook.dev'));
    const users = () => api.env.DB.raw.prepare('SELECT * FROM users').all();
    page.once('dialog', (d) => d.dismiss());
    await page.getByRole('button', { name: 'Delete account' }).click();
    expect(users()).toHaveLength(1);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Delete account' }).click();
    await expect(page.getByLabel('Email')).toBeVisible();
    expect(users()).toHaveLength(0);
  });

  test('an ended session shows the form again instead of a stale name', async ({ page }) => {
    await page.goto(await requestLink(page, 'old@casebook.dev'));
    await expect(page.locator('#account-signed-in')).toBeVisible();
    api.env.DB.raw.exec('DELETE FROM sessions');
    await page.reload();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.locator('[data-casebook-auth-label]').first()).toHaveText('Sign in');
  });

  test('explains a bad address, a limit and a lost connection', async ({ page, context }) => {
    await page.goto('/account/');
    const send = page.getByRole('button', { name: 'Send sign-in link' });
    const alert = page.locator('#account-error');
    await page.getByLabel('Email').fill('nope');
    await send.click();
    await expect(alert).toHaveText(/valid email/);
    await page.getByLabel('Email').fill('a@b.co');
    for (let i = 1; i <= 4; i++) {
      await send.click();
      await expect(send).toBeEnabled();
    }
    await expect(alert).toHaveText(/Wait an hour/);
    await context.route(`${api.url}/**`, (route) => route.abort());
    await send.click();
    await expect(alert).toHaveText(/Check your connection/);
  });

  test('progress follows the account to a second device, settings do not', async ({ page, browser, baseURL }) => {
    await page.addInitScript(([key]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ casesStarted: ['key-prop-identity'], casesCompleted: ['inp-long-tasks'], caseyIntensity: 'quiet', lastSlug: 'key-prop-identity', caseProgress: { 'key-prop-identity': { chapter: 'demo', pct: 0.5, at: 100 } } }));
    }, [PROGRESS]);
    await page.goto(await requestLink(page, 'two@casebook.dev'));
    await expect.poll(() => stored().casesCompleted).toEqual(['inp-long-tasks']);

    const second = await browser.newContext({ baseURL });
    await openSignIn(second);
    const laptop = await second.newPage();
    await laptop.goto(await requestLink(laptop, 'two@casebook.dev'));
    await expect(laptop.locator('#account-signed-in [data-casebook-account-stats]')).toHaveText('1 case completed, 1 started');
    expect((await progress(laptop)).caseyIntensity ?? 'full').toBe('full');
    await laptop.goto('/cases/');
    await expect(laptop.getByRole('link', { name: 'Continue last case, 50%' })).toBeVisible();
    await second.close();
  });

  test('the hub picks up what another device did since', async ({ page }) => {
    await page.goto(await requestLink(page, 'hub@casebook.dev'));
    await expect.poll(() => stored().lastSlug).toBe(null);
    api.env.DB.raw.prepare('UPDATE progress SET json = ?').run(JSON.stringify({ casesStarted: ['inp-long-tasks'], lastSlug: 'inp-long-tasks', caseProgress: { 'inp-long-tasks': { chapter: 'demo', pct: 0.4, at: Date.now() } } }));
    await page.goto('/cases/');
    await expect(page.getByRole('link', { name: 'Continue last case, 40%' })).toHaveAttribute('href', '/inp-long-tasks/');
  });

  test('resetting while signed in clears the account too, and it stays cleared', async ({ page }) => {
    await page.goto(await requestLink(page, 'reset@casebook.dev'));
    await expect(page.locator('#account-signed-in')).toBeVisible();
    await page.goto('/inp-long-tasks/');
    await page.evaluate(() => (window as any).CaseyCompanion.recordEvent('case-completed', { slug: 'inp-long-tasks' }));
    await page.goto('/cases/');
    await expect.poll(() => stored().casesCompleted).toEqual(['inp-long-tasks']);

    const done = synced(page);
    await page.evaluate(() => (window as any).CaseyCompanion.resetCompanion());
    await done;
    await expect.poll(() => stored().casesCompleted).toEqual([]);
    await page.reload();
    await expect.poll(async () => (await progress(page)).casesCompleted).toEqual([]);
  });

  test('a reset made offline still counts once the reader is back', async ({ page, context }) => {
    await page.goto(await requestLink(page, 'offline@casebook.dev'));
    await expect(page.locator('#account-signed-in')).toBeVisible();
    await page.goto('/inp-long-tasks/');
    await page.evaluate(() => (window as any).CaseyCompanion.recordEvent('case-completed', { slug: 'inp-long-tasks' }));
    await page.goto('/cases/');
    await expect.poll(() => stored().casesCompleted).toEqual(['inp-long-tasks']);
    await context.setOffline(true);
    await page.evaluate(() => (window as any).CaseyCompanion.resetCompanion());
    await context.setOffline(false);
    await page.goto('/cases/');
    await expect.poll(() => stored().casesCompleted).toEqual([]);
  });

  test('a signed-out reader never calls the API', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', (r) => { if (r.url().startsWith(api.url) || /casebook-sync|progress-merge/.test(r.url())) calls.push(r.url()); });
    await page.goto('/inp-long-tasks/', { waitUntil: 'networkidle' });
    expect(calls).toEqual([]);
  });
});
