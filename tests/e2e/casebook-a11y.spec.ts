import { test, expect } from '@playwright/test';
import { readFileSync } from 'fs';
import tokens from '../../lib/tokens.js';
import liveSlugs from '../fixtures/live-slugs.json' assert { type: 'json' };
import { seedDueReviews } from './helpers';
import tools from '../../src/_data/tools.json' assert { type: 'json' };

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { THEMES } = tokens;
const DEFAULT_PAGES = [
  '/book/kit/', '/book/kit/adr-template/', '/book/cheatsheet/', '/book/plan/', '/book/designs/01-typeahead/', '/book/red-flags/', '/book/challenges/', '/book/challenges/01-debounce-throttle/', '/book/checks/', '/book/checks/01-debounce-throttle/', '/book/comparisons/', '/book/diagrams/', '/book/labs/', '/book/numbers/', '/book/map/', '/book/part-13/',
  '/',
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
  '/library/',
  '/companies/',
  '/companies/ebay/',
  '/about/',
  '/privacy/',
  '/search/',
  '/search/?q=focus',
  '/account/',
  '/review/',
  '/quiz/',
  '/interview/questions/',
  '/interview/',
  '/whats-new/',
  '/links/',
  '/glossary/',
  '/open-source/',
  '/glossary/#images',
  '/book/',
  '/book/01-debounce-throttle/',
  '/book/quiz/',
  '/book/cards/',
  '/book/drill/',
  '/book/rounds/01-typeahead/',
  '/book/concepts/',
  '/404.html',
  '/offline/',
  '/cases/',
  '/checked/',
  '/tracks/',
  '/tracks/patterns-ux/',
  '/tracks/patterns-ux/cheatsheet/',
  '/agents/',
  '/corrections/',
  '/interview/two-weeks/',
  '/errors/',
  '/resize-observer-loop/',
  '/focus-visible-not-outline-none/',
  '/mcp-host-client-server/',
  '/embed/key-prop-identity/',
  '/styleguide/',
  '/tools/',
  ...Object.keys(tools).map((slug) => `/tools/${slug}/`),
  '/challenges/',
  ...['departure-board', 'plant-finder', 'lights-out', 'slow-aquarium', 'restless-answer', 'approve-before-it-sends', 'agent-draws-the-screen'].map((slug) => `/challenges/${slug}/`),
];
const PAGES = process.env.PAGES ? process.env.PAGES.split(",") : DEFAULT_PAGES;

for (const url of PAGES) {
  test(`axe: ${url} has no WCAG 2.2 AA violations in any theme`, async ({ page }) => {
    // A challenge page carries its model answers, and one axe run there takes ~20 s.
    test.setTimeout(120_000 + THEMES.length * 30_000);
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addScriptTag({ content: axeSource });
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
    const found: string[] = [];
    for (const theme of THEMES) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const { violations } = await page.evaluate(() =>
        (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
      );
      for (const v of violations) {
        for (const n of v.nodes.slice(0, 3)) found.push(`[${theme}] ${v.id}: ${n.target.join(' ')} ${n.any?.[0]?.message ?? ''}`);
      }
    }
    expect(found, found.join('\n')).toEqual([]);
  });
}

for (const vp of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  for (const path of ['/key-prop-identity/', '/', '/library/', '/writing/', '/account/', '/search/?q=react', '/review/', '/interview/two-weeks/']) {
    test(`keyboard walk of ${path} at ${vp.width}px: every stop is visible and ringed, and Tab reaches the content`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(vp);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      if (path === '/review/') await page.addInitScript(seedDueReviews, liveSlugs.slice(0, 3));
      await page.goto(path, { waitUntil: 'networkidle' });
      if (path === '/review/') await expect(page.locator('#review-deck')).toBeVisible();
      const problems: string[] = [];
      const stops: string[] = [];
      for (let i = 0; i < 300; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          if (el.dataset.walked) return { repeat: true } as any;
          el.dataset.walked = '1';
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const seen = el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
          const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
          const id = `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}"`;
          return { id, inMain: !!el.closest('main'), w: r.width, h: r.height, onScreen: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, ring, seen };
        });
        if (!info || info.repeat) break;
        stops.push(info.id + (info.inMain ? ' [main]' : ''));
        if (!info.w || !info.h) problems.push(`${info.id}: zero size`);
        else if (!info.seen) problems.push(`${info.id}: invisible`);
        else if (!info.onScreen) problems.push(`${info.id}: off screen`);
        else if (!info.ring) problems.push(`${info.id}: no focus ring`);
      }
      expect(stops.some((s) => s.endsWith('[main]')), stops.join('\n')).toBe(true);
      expect(problems, problems.join('\n')).toEqual([]);
    });
  }
}

test.describe('forced colours', () => {
  test.use({ forcedColors: 'active' });
  const bg = (l: import('@playwright/test').Locator) => l.evaluate((e) => getComputedStyle(e).backgroundColor);

  test('selected chips and segments stay distinct, demo buttons keep an edge', async ({ page }) => {
    await page.goto('/cases/');
    expect(await bg(page.locator('.seg-btn--active'))).not.toBe(await bg(page.locator('.seg-btn:not(.seg-btn--active)').first()));
    await page.goto('/library/');
    expect(await bg(page.locator('.chip[aria-pressed="true"]').first())).not.toBe(await bg(page.locator('.chip[aria-pressed="false"]').first()));
    await page.goto('/alt-text-decorative/');
    for (const w of await page.locator('.case-demo button').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).borderTopWidth)))) expect(w).toBeGreaterThan(0);
  });

  // Forced colours drops box-shadow, so a shadow-only ring vanishes.
  test('Casey\'s avatar button keeps a focus outline', async ({ page }) => {
    await page.goto('/cases/');
    await page.keyboard.press('Shift');
    const avatar = page.locator('[data-casey-hub-play]');
    await avatar.focus();
    const ring = await avatar.evaluate((e) => ({ visible: e.matches(':focus-visible'), style: getComputedStyle(e).outlineStyle, width: parseFloat(getComputedStyle(e).outlineWidth) }));
    expect(ring.visible).toBe(true);
    expect(ring.style).not.toBe('none');
    expect(ring.width).toBeGreaterThan(0);
  });
});
