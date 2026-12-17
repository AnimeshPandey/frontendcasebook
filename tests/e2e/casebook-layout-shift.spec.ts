import { test, expect } from '@playwright/test';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebKit does not report layout shifts');

const late = (ms: number) => async (route: import('@playwright/test').Route) => {
  await new Promise((r) => setTimeout(r, ms));
  await route.continue();
};

for (const width of [412, 1350]) {
  for (const path of ['/glossary/', '/about/', '/writing/', '/book/quiz/', '/search/?q=react', '/interview/']) {
    test(`${path} at ${width}px stays put when fonts, scripts and data arrive late`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 412 ? 823 : 940 });
      await page.clock.setFixedTime(new Date('2026-12-17T12:00:00'));
      await page.route('**/*.woff2', late(400));
      await page.route('**/assets/**/*.js*', late(700));
      await page.route('**/*.json*', late(1000));
      await page.addInitScript(() => {
        (window as any).__cls = 0;
        (window as any).__moved = [];
        new PerformanceObserver((list) => {
          const at = (r: DOMRectReadOnly) => `${Math.round(r.y)}+${Math.round(r.height)}`;
          for (const e of list.getEntries() as any[]) {
            (window as any).__cls += e.value;
            (window as any).__moved.push(`${e.value.toFixed(3)} ${e.sources.map((s: any) => `${s.node?.className || s.node?.nodeName} ${at(s.previousRect)} to ${at(s.currentRect)}`).join(', ')}`);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const { cls, moved } = await page.evaluate(() => ({ cls: (window as any).__cls, moved: (window as any).__moved }));
      expect(cls, moved.join('\n')).toBeLessThan(0.1);
    });
  }
}

test('clearing a linked search brings back the idle suggestion', async ({ page }) => {
  await page.goto('/search/?q=react');
  const bubble = page.locator('#search-casey-bubble');
  await expect(page.locator('#casebook-search-results li').first()).toBeVisible();
  await expect(bubble).toBeHidden();
  await page.locator('#casebook-search-input').fill('');
  await expect(bubble).toBeVisible();
  await expect(bubble).not.toBeEmpty();
});
