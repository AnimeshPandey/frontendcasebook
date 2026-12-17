import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

async function checkFit(page: Page) {
  await page.addScriptTag({ content: readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8') });
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => { document.documentElement.setAttribute('data-theme', t); }, theme);
    const violations = await page.evaluate(() => (window as any).axe.run('.case-demo', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }).then((r: any) => r.violations.map((v: any) => v.id + ' ' + v.nodes[0].target)));
    expect(violations, theme).toEqual([]);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  const vp = page.locator('.case-demo__viewport');
  expect(await vp.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
}

test('progress bars: guess with the keyboard, then see the study', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/fake-loading-progress/');
  const demo = page.locator('.case-demo');
  await expect(demo.getByText('Both took 5.5 seconds.')).toHaveCount(0);
  await demo.getByRole('button', { name: 'Play both' }).focus();
  await page.keyboard.press('Enter');
  await demo.getByRole('button', { name: 'B felt faster' }).press('Enter', { timeout: 20_000 });
  await expect(demo.getByText('You said: B felt faster.')).toBeVisible();
  await expect(demo.getByRole('listitem')).toHaveCount(9);
  await checkFit(page);
  await demo.getByRole('button', { name: 'Start again' }).click();
  await expect(demo.getByRole('button', { name: 'Play both' })).toBeFocused();
});
