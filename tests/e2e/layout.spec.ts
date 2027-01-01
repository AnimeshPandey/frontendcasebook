import { test, expect, type Page } from '@playwright/test';
import { layoutAudit } from '../lib/layout-audit.js';
import tools from '../../src/_data/tools.json' assert { type: 'json' };

// ponytail: the portfolio's scripts/sweep.mjs sizes and page types, so CI fails where the sweep would.
const SIZES = '280x653,320x568,344x882,360x640,375x812,390x844,412x915,430x932,480x800,540x720,600x960,653x280,667x375,720x1280,768x1024,820x1180,844x390,853x1280,912x1368,932x430,1024x600,1024x1366,1180x820,1280x720,1366x768,1440x900,1536x864,1920x1080,2560x1440'
  .split(',').map((s) => s.split('x').map(Number));
const PAGES = process.env.PAGES ? process.env.PAGES.split(",") : [
  '/',
  '/errors/',
  '/incidents/',
  '/traces/',
  '/traces/the-account-page-in-single-file/',
  '/incidents/blank-screen-after-deploy/',
  '/incidents/filter-that-takes-half-a-second/',
  '/phone/',
  '/maps/speed/',
  '/map/',
  '/maps/forms/',
  '/debugging/',
  '/hydration-two-trees/',
  '/ab-test-peeking/',
  '/xss-innerhtml-trap/',
  '/embed/key-prop-identity/',
  '/book/',
  '/book/01-debounce-throttle/',
  '/book/quiz/',
  '/book/cards/',
  '/book/kit/adr-template/',
  '/book/plan/',
  '/book/map/',
  '/book/red-flags/',
  '/book/labs/',
  '/book/numbers/',
  '/a2a-agent-card-discovery/',
  '/book/part-13/',
  '/book/designs/01-typeahead/',
  '/challenges/departure-board/',
  '/guides/',
  '/studies/',
  '/studies/message-ticks/',
  '/studies/message-ticks/build/',
  '/studies/adaptive-video/',
  '/studies/adaptive-video/build/',
  '/studies/pending-payment/',
  '/studies/pending-payment/build/',
  '/studies/branching-chat/',
  '/studies/branching-chat/build/',
  '/studies/not-interested/',
  '/studies/not-interested/build/',
  '/studies/moving-car/',
  '/studies/moving-car/build/',
  '/studies/short-video/',
  '/studies/short-video/build/',
  '/studies/push-notifications/',
  '/studies/push-notifications/build/',
  '/studies/resume-playback/',
  '/studies/resume-playback/build/',
  '/studies/typing-indicator/',
  '/studies/typing-indicator/build/',
  '/studies/endless-feed/',
  '/studies/endless-feed/build/',
  '/studies/read-position/',
  '/studies/read-position/build/',
  '/studies/match-found/',
  '/studies/match-found/build/',
  '/studies/home-rows/',
  '/studies/home-rows/build/',
  '/studies/video-grid/',
  '/studies/video-grid/build/',
  '/studies/voice-interrupt/',
  '/studies/voice-interrupt/build/',
  '/studies/deep-link/',
  '/studies/deep-link/build/',
  '/studies/live-cursors/',
  '/studies/live-cursors/build/',
  '/studies/call-controls/',
  '/studies/call-controls/build/',
  '/studies/seek-preview/',
  '/studies/seek-preview/build/',
  '/studies/review-card/',
  '/studies/link-preview/',
  '/studies/link-preview/build/',
  '/studies/stories/',
  '/studies/stories/build/',
  '/studies/live-comments/',
  '/studies/live-comments/build/',
  '/studies/photo-upload/', '/studies/card-field/', '/studies/like-button/', '/studies/pull-to-refresh/', '/studies/map-pan-and-zoom/', '/studies/one-time-code/', '/studies/search-suggestions/', '/studies/streamed-answer/', '/studies/artwork-per-viewer/', '/studies/bank-round-trip/', '/studies/arrival-estimate/', '/studies/masonry-board/', '/studies/block-editor/', '/studies/code-suggestions/', '/studies/remote-play/', '/studies/cart-merge/', '/studies/delete-account/', '/studies/translate-post/', '/studies/undo-send/', '/studies/price-chart/', '/studies/offline-downloads/', '/studies/passkey-sign-in/', '/studies/resumable-upload/', '/studies/streamed-first-screen/',
  '/studies/photo-upload/build/', '/studies/card-field/build/', '/studies/like-button/build/', '/studies/pull-to-refresh/build/', '/studies/map-pan-and-zoom/build/', '/studies/one-time-code/build/', '/studies/search-suggestions/build/', '/studies/streamed-answer/build/', '/studies/artwork-per-viewer/build/', '/studies/bank-round-trip/build/', '/studies/arrival-estimate/build/', '/studies/masonry-board/build/', '/studies/block-editor/build/', '/studies/code-suggestions/build/', '/studies/remote-play/build/', '/studies/cart-merge/build/', '/studies/delete-account/build/', '/studies/translate-post/build/', '/studies/undo-send/build/', '/studies/price-chart/build/', '/studies/offline-downloads/build/', '/studies/passkey-sign-in/build/', '/studies/resumable-upload/build/', '/studies/streamed-first-screen/build/',
  '/studies/co-editing/',
  '/studies/co-editing/build/',
  '/guides/ai/rag-pipeline/',
  '/guides/ai/evals/',
  '/guides/ai/tool-use/',
  '/guides/ai/mcp-server/',
  '/guides/ai/agent-design-round/',
  '/guides/backend/api-design/',
  '/guides/system-design/capacity-estimates/',
  '/guides/fde/connecting-customer-systems/',
  '/guides/fde/discovery-and-scoping/',
  '/guides/fde/the-role-and-the-interview-loop/',
  '/guides/backend/idempotency-keys/',
  '/guides/backend/indexes-and-query-plans/',
  '/guides/backend/transactions-and-isolation/',
  '/guides/backend/webhooks-and-outbox/',
  '/guides/coding/sql-round/',
  '/guides/system-design/rate-limiter/',
  '/guides/coding/concurrency-limit/',
  '/guides/dsa/',
  '/guides/dsa/sliding-window/',
  '/guides/dsa/two-pointers/',
  '/guides/dsa/prefix-sums/',
  '/guides/dsa/which-pattern/',
  '/guides/dsa/binary-search/',
  '/guides/dsa/maps-and-sets/',
  '/guides/dsa/stacks/',
  '/guides/dsa/merge-intervals/',
  '/guides/dsa/heaps/',
  '/guides/dsa/lru-cache/',
  '/guides/dsa/trees/',
  '/guides/dsa/dependency-order/',
  '/guides/dsa/dynamic-programming/',
  '/guides/dsa/monotonic-stack/',
  '/guides/dsa/union-find/',
  '/guides/dsa/backtracking/',
  '/guides/dsa/linked-list/',
  '/guides/dsa/trie/',
  '/guides/dsa/greedy/',
  '/guides/dsa/deque/',
  '/guides/dsa/grid-search/',
  '/guides/dsa/merge-sort/',
  '/guides/dsa/shortest-path/',
  '/guides/dsa/bloom-filter/',
  '/guides/dsa/consistent-hashing/',
  '/guides/dsa/quickselect/',
  '/guides/dsa/search-tree/',
  '/guides/dsa/ring-buffer/',
  '/guides/dsa/reservoir-sampling/',
  '/guides/dsa/string-matching/',
  '/guides/dsa/recursion/', '/guides/dsa/bit-tricks/', '/guides/dsa/spanning-trees/', '/guides/dsa/sweep-line/',
  '/guides/ai/streaming-through-your-server/',
  '/writing/',
  '/writing/fit-headline/',
  '/challenges/',
  '/tapes/',
  '/fetch-race-abort/session/',
  '/whats-new/',
  '/glossary/',
  '/search/',
  '/interview/',
  '/review/',
  '/quiz/',
  '/interview/questions/',
  '/library/',
  '/companies/',
  '/about/',
  '/contact/',
  '/404.html',
  '/offline/',
  '/styleguide/',
  '/tracks/',
  '/tracks/patterns-ux/',
  '/tracks/patterns-ux/cheatsheet/',
  '/agents/',
  '/corrections/',
  '/interview/two-weeks/',
  '/tools/',
  ...Object.keys(tools).map((slug) => `/tools/${slug}/`),
];

// Decided exceptions; the test at the end checks each still holds.
const EXCEPT = [{ selector: '#mobile-casey-bubble', reason: '2-line preview, tap opens the rest, Animesh 18 Dec' }];

async function sweep(page: Page, sizes: number[][]) {
  const found: string[] = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))));
    for (const p of await page.evaluate(layoutAudit, { width, touch: width < 1024, except: EXCEPT })) found.push(`${width}x${height}: ${p}`);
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

test("the flagship's dock waits below the demo, then keeps its Listen button's name", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/hydration-two-trees/');
  const dock = page.locator('#casey-dock');
  await expect(dock).toBeHidden();
  await page.locator('[data-chapter="hook"] h2').evaluate((h) => h.scrollIntoView({ behavior: 'instant' }));
  await expect(dock).toBeVisible();
  await expect(dock.locator('.casey-coach__voice')).toHaveAccessibleName('Listen');
});

test.describe('decided exceptions', () => {
  test.use({ isMobile: true, hasTouch: true });
  for (const text of [100, 200]) {
    test(`${EXCEPT[0].selector} at ${text}% text: ${EXCEPT[0].reason}`, async ({ page, browserName }) => {
      test.skip(text === 200 && browserName !== 'chromium', 'text size needs CDP');
      if (text === 200) await (await page.context().newCDPSession(page)).send('Page.setFontSizes' as any, { fontSizes: { standard: 32, fixed: 26 } } as any);
      for (const path of ['/hydration-two-trees/', '/xss-innerhtml-trap/']) for (const [width, height] of [[280, 653], [375, 812], [430, 932]]) {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        const dock = page.locator('#casey-dock'), bubble = page.locator(EXCEPT[0].selector);
        await page.locator('[data-chapter="hook"] h2').evaluate((h) => h.scrollIntoView({ behavior: 'instant' }));
        await expect(dock).toBeVisible();
        expect(await bubble.evaluate((b) => getComputedStyle(b).webkitLineClamp), `${path} ${width}: a 2-line preview`).toBe('2');
        // Casey's line changes after load; compare the two reads of the same line.
        await expect.poll(async () => {
          const ax = (await bubble.ariaSnapshot()).replace(/^- paragraph: /, '');
          return (ax.startsWith('"') ? JSON.parse(ax) : ax).replace(/\s+/g, ' ') === (await bubble.textContent())!.replace(/\s+/g, ' ').trim();
        }, { message: 'screen readers get the whole line' }).toBe(true);
        const box = (await bubble.boundingBox())!;
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 6);
        await expect(dock).toHaveClass(/casey-coach--open/);
        // Open, the line is no longer clamped; a long one scrolls in its own box.
        expect(await bubble.evaluate((b) => { const cs = getComputedStyle(b); return cs.webkitLineClamp === 'none' && (b.scrollHeight - b.clientHeight <= 1 || cs.overflowY === 'auto'); }), 'opened, the whole line can be read').toBe(true);
      }
    });
  }
});
