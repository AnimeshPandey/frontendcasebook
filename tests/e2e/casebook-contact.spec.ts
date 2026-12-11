import { test, expect } from '@playwright/test';

test('About page contact: form posts to Web3Forms, or falls back to email', async ({ page }) => {
  let posted: Record<string, string> | null = null;
  await page.route('https://api.web3forms.com/submit', async (route) => {
    posted = route.request().postDataJSON();
    await route.fulfill({ json: { success: true } });
  });
  await page.goto('/about/');
  const form = page.locator('#casebook-contact');

  if (!(await form.count())) {
    await expect(page.locator('#contact + p a[href^="mailto:"]')).toBeVisible();
    return;
  }

  await page.getByLabel('Name').fill('Test Reader');
  await page.getByLabel('Email', { exact: true }).fill('reader@example.test');
  await page.getByLabel('Message').fill('Test message');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('[data-contact-status]')).toContainText('on its way');
  expect(posted).toMatchObject({ name: 'Test Reader', subject: 'The Frontend Casebook: new message' });
  expect(posted!.access_key).toBeTruthy();
});
