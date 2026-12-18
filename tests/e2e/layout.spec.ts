import { test, expect, type Page } from '@playwright/test';
import { layoutAudit } from '../lib/layout-audit.js';

const PHONES = [[280, 653], [320, 568], [360, 640], [375, 812], [390, 844], [430, 932], [653, 280], [667, 375], [768, 1024]];
const CASES = ['/hydration-two-trees/', '/xss-innerhtml-trap/', '/ab-test-peeking/'];

// ponytail: same audit the portfolio's scripts/sweep.mjs runs at 29 sizes.
async function sweep(page: Page, sizes: number[][], only = /./) {
  const found: string[] = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))));
    for (const p of await page.evaluate(layoutAudit, { width, touch: width < 1024 })) if (only.test(p)) found.push(`${width}x${height}: ${p}`);
  }
  return found;
}

test.use({ isMobile: true, hasTouch: true });
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

test('every link and button is at least 44px tall on a touch screen', async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of ['/', ...CASES, '/book/', '/book/01-debounce-throttle/', '/book/quiz/', '/challenges/departure-board/']) {
    await page.goto(path);
    expect(await sweep(page, PHONES, /small target/), path).toEqual([]);
  }
});

test("the dock's Listen button keeps its word inside it", async ({ page }) => {
  for (const path of CASES) {
    await page.goto(path);
    expect(await sweep(page, PHONES, /btn-label/), path).toEqual([]);
    await expect(page.locator('#casey-dock .casey-coach__voice')).toHaveAccessibleName('Listen');
  }
});

test("Casey's phone dock shows the whole line, on the screen", async ({ page }) => {
  for (const path of CASES) {
    await page.goto(path);
    expect(await sweep(page, PHONES, /casey-coach/), path).toEqual([]);
  }
});

test("the home page shows all of Casey's welcome", async ({ page }) => {
  await page.goto('/');
  expect(await sweep(page, PHONES, /casey-hub/)).toEqual([]);
});

test('hints in text boxes are never cut short', async ({ page }) => {
  for (const path of ['/', '/search/', '/companies/', '/about/', '/writing/', '/hydration-two-trees/']) {
    await page.goto(path);
    expect(await sweep(page, PHONES, /hint cut/), path).toEqual([]);
  }
});

test("nothing scrolls sideways or gets cut with the browser's text size doubled", async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'needs CDP');
  test.setTimeout(120_000);
  await (await page.context().newCDPSession(page)).send('Page.setFontSizes' as any, { fontSizes: { standard: 32, fixed: 26 } } as any);
  for (const path of ['/', '/hydration-two-trees/', '/ab-test-peeking/', '/xss-innerhtml-trap/', '/book/01-debounce-throttle/', '/challenges/departure-board/', '/about/']) {
    await page.goto(path);
    expect(await sweep(page, [...PHONES, [720, 1280]], /sideways|past the edge|cut off|off the screen/), path).toEqual([]);
  }
});
