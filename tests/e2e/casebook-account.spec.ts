import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { serveApi } from '../helpers/api.mjs';

/* Runs the real API worker over an in-memory database; only the email is faked. */
let api: Awaited<ReturnType<typeof serveApi>>;
test.beforeEach(async ({ baseURL }) => { api = await serveApi(baseURL!); });
test.afterEach(() => api.close());

/** The build ships with sign-in off; this serves pages as they will be with it on. */
async function openSignIn(context: BrowserContext) {
  // Chrome asks before a rewritten page may call 127.0.0.1.
  await context.grantPermissions(['local-network-access']);
  await context.route((url) => url.port === new URL(test.info().project.use.baseURL!).port, async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    const body = (await response.text()).replace('<html ', `<html data-api="${api.url}" `);
    await route.fulfill({ response, body });
  });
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

test.describe('Casebook account', () => {
  test.beforeEach(({ context }) => openSignIn(context));

  test('an emailed link signs in, survives a reload, works once and leaves no token in the address', async ({ page, context }) => {
    const link = await requestLink(page, 'reader@casebook.dev');
    await page.goto('/');
    await page.goto(link);
    await expect(page.locator('#account-signed-in-email')).toHaveText('reader@casebook.dev');
    expect(page.url()).not.toContain('token');
    await expect(page.locator('[data-casebook-auth-label]').first()).toHaveText('Account');

    await page.reload();
    await expect(page.locator('#account-signed-in-email')).toHaveText('reader@casebook.dev');
    expect(await page.evaluate(() => document.cookie)).not.toContain('cb_session');

    await context.clearCookies();
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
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
});
