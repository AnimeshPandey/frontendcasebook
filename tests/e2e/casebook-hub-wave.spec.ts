import { test, expect, type Page } from '@playwright/test';
import { resetCasebookStorage } from './helpers';

// 0.6 is the idle roll that used to pick a wave.
async function wavesOver(page: Page, firstVisit: boolean) {
  await resetCasebookStorage(page);
  await page.addInitScript((first) => {
    if (!first) localStorage.setItem('casebook-visited', '1');
    Math.random = () => 0.6;
    (window as any).__poses = [];
    new MutationObserver((list) => {
      for (const m of list) {
        const el = m.target as HTMLImageElement;
        if (el.matches?.('.casey-hub img')) (window as any).__poses.push(el.getAttribute('src'));
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['src'] });
  }, firstVisit);
  await page.clock.install();
  await page.goto('/cases/');
  await expect(page.locator('[data-casey-hub-avatar]')).toBeVisible();
  // Poses swap after a real img.decode(), so step the fake clock and let each one land.
  for (let t = 0; t < 60_000; t += 200) {
    await page.clock.runFor(200);
    await new Promise((r) => setTimeout(r, 20));
  }
  const poses: string[] = await page.evaluate(() => (window as any).__poses);
  expect(poses.length, 'the idle loop ran').toBeGreaterThan(4);
  return poses.filter((src) => /\/wave\.\w+/.test(src)).length;
}

test.describe('Casey on the hub', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('waves once on a first visit, and not again while idle', async ({ page }) => {
    expect(await wavesOver(page, true)).toBe(1);
  });

  test('does not wave at a returning reader', async ({ page }) => {
    expect(await wavesOver(page, false)).toBe(0);
  });
});
