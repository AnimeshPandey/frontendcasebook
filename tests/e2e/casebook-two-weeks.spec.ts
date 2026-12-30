import { test, expect } from '@playwright/test';
import { readFileSync } from 'fs';
import tokens from '../../lib/tokens.js';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

test.describe('interview in two weeks', () => {
  test('makes a dated plan from the picked topics, and keeps ticks on this device', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-04T09:00:00'));
    await page.goto('/interview/two-weeks/');
    const form = page.locator('[data-plan-form]');
    await form.getByRole('button', { name: 'Make my plan' }).click();
    await expect(page.locator('[data-plan-error]')).toHaveText('Pick at least one topic.');

    await form.getByRole('checkbox', { name: /^React/ }).check();
    await form.getByRole('checkbox', { name: /^CSS/ }).first().check();
    await form.getByRole('radio', { name: 'Staff' }).check();
    await expect(page.locator('#plan-start')).toHaveValue('2027-01-04');
    await form.getByRole('button', { name: 'Make my plan' }).click();

    const days = page.locator('[data-plan-days] > li');
    await expect(days).toHaveCount(14);
    await expect(days.first()).toHaveAttribute('aria-current', 'date');
    await expect(days.first().locator('h3')).toContainText('Day 1');
    await expect(days.nth(13).locator('h3')).toContainText('Day 14');
    await expect(days.nth(6).getByRole('link', { name: /Review/ })).toHaveAttribute('href', '/review/');
    await expect(page.locator('#plan-h')).toBeFocused();
    await expect(days.nth(4).getByRole('link', { name: /^45 minute mock round/ })).toHaveAttribute('href', '/book/rounds/01-typeahead/');
    await expect(days.getByRole('link', { name: /^Read the guide/ }).first()).toHaveAttribute('href', /^\/guides\//);

    await page.addScriptTag({ content: axeSource });
    const found: string[] = [];
    for (const theme of tokens.THEMES) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const { violations } = await page.evaluate(() => (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
      for (const v of violations) found.push(`[${theme}] ${v.id}: ${v.nodes[0].target.join(' ')}`);
    }
    expect(found, found.join('\n')).toEqual([]);

    const first = days.first().getByRole('checkbox').first();
    await first.check();
    await page.reload();
    await expect(page.locator('[data-plan-days] > li').first().getByRole('checkbox').first()).toBeChecked();
    await expect(form).toBeHidden();

    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Delete the plan' }).click();
    await expect(form).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('casebook-plan-v1'))).toBeNull();
  });
});
