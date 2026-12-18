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

test('bundle size: the slider shows which check notices first', async ({ page }) => {
  await page.goto('/bundle-analyzer-chunk/');
  const demo = page.locator('.case-demo');
  const slider = demo.getByRole('slider', { name: /Languages packed/ });
  const notices = demo.getByText('Notices', { exact: true });
  await demo.locator('.case-demo__btn[data-demo-state="fixed"]').click();
  await expect(slider).toHaveAttribute('aria-valuetext', '200 languages, main.js is 380 KB, 3 of 3 checks notice');
  await checkFit(page);
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', '1 language, main.js is 210 KB, 0 of 3 checks notice');
  await expect(notices).toHaveCount(0);
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  await expect(notices).toHaveCount(1);
  await demo.getByRole('button', { name: 'Raw size number' }).click();
  await expect(demo.getByText('Nothing here tells you.')).toBeVisible();
  await checkFit(page);
});

test('context window: play, pause and step through both runs', async ({ page }) => {
  await page.clock.install();
  await page.goto('/context-window-budget/');
  const demo = page.locator('.case-demo');
  const slider = demo.getByRole('slider', { name: 'Step in the run' });
  await demo.getByRole('button', { name: 'Play' }).click();
  await page.clock.runFor(2500);
  await expect(slider).toHaveValue('1');
  await demo.getByRole('button', { name: 'Pause' }).click();
  await page.clock.runFor(5000);
  await expect(slider).toHaveValue('1');
  await slider.press('End');
  await expect(demo.getByText('35,700 of 32,000, 3,700 over')).toBeVisible();
  await expect(demo.getByText('No answer.')).toBeVisible();
  await checkFit(page);
  await demo.getByRole('button', { name: 'Fetch when needed' }).click();
  await expect(demo.getByText('Answered')).toHaveCount(0);
  await demo.getByRole('slider').press('End');
  await expect(demo.getByText('Answered, with 18,000 tokens of room left.')).toBeVisible();
  await expect(demo.getByText('27,100 tokens in 4 calls')).toBeVisible();
  await checkFit(page);
  await demo.getByRole('button', { name: 'Replay' }).click();
  await expect(demo.getByRole('slider')).toHaveValue('0');
});
