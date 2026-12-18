import { test, expect, type Page } from '@playwright/test';
import { layoutAudit } from '../lib/layout-audit.js';

// ponytail: the portfolio's scripts/sweep.mjs sizes and page types, so CI fails where the sweep would.
const SIZES = '280x653,320x568,344x882,360x640,375x812,390x844,412x915,430x932,480x800,540x720,600x960,653x280,667x375,720x1280,768x1024,820x1180,844x390,853x1280,912x1368,932x430,1024x600,1024x1366,1180x820,1280x720,1366x768,1440x900,1536x864,1920x1080,2560x1440'
  .split(',').map((s) => s.split('x').map(Number));
const PAGES = ['/', '/hydration-two-trees/', '/ab-test-peeking/', '/xss-innerhtml-trap/', '/book/', '/book/01-debounce-throttle/', '/book/quiz/', '/book/cards/', '/challenges/departure-board/', '/writing/', '/whats-new/', '/glossary/', '/search/', '/interview/', '/review/', '/library/', '/companies/', '/about/', '/contact/', '/404.html'];

async function sweep(page: Page, sizes: number[][]) {
  const found: string[] = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))));
    for (const p of await page.evaluate(layoutAudit, { width, touch: width < 1024 })) found.push(`${width}x${height}: ${p}`);
  }
  return found;
}

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

for (const touch of [true, false]) {
  test.describe(touch ? 'touch, under 1024px' : 'mouse, 1024px and up', () => {
    test.use({ isMobile: touch, hasTouch: touch });
    const sizes = SIZES.filter(([w]) => (w < 1024) === touch);
    for (const path of PAGES) for (const text of [100, 200]) {
      test(`${path} fits at ${text}% text`, async ({ page, browserName }) => {
        test.skip(text === 200 && browserName !== 'chromium', 'text size needs CDP');
        test.setTimeout(90_000);
        if (text === 200) await (await page.context().newCDPSession(page)).send('Page.setFontSizes' as any, { fontSizes: { standard: 32, fixed: 26 } } as any);
        await page.goto(path);
        expect(await sweep(page, sizes)).toEqual([]);
      });
    }
  });
}

test("the dock's Listen button keeps its accessible name", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/hydration-two-trees/');
  await expect(page.locator('#casey-dock .casey-coach__voice')).toHaveAccessibleName('Listen');
});
