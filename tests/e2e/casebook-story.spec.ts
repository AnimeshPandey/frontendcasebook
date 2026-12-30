import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import { resetCasebookStorage } from './helpers';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PILOT = '/inp-long-tasks/';
const count = (page: Page) => page.locator('.story__count');

async function play(page: Page, url = PILOT) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.locator('#case-story-btn').click();
  await expect(page.locator('dialog.story')).toHaveJSProperty('open', true);
}

test.beforeEach(async ({ page }) => { await resetCasebookStorage(page); });

const STORY = [
  'the-policy-that-was-deleted',
  'every-customer-twice',
  'the-list-that-preloaded-every-row-you-scrolled-past',
  'the-budget-that-passed-while-the-bundle-grew',
  'the-seat-map-with-no-seats',
  'the-words-typed-before-the-app-arrived',
  'the-button-that-changed-after-a-visit',
  'the-toggle-that-still-looked-on',
  'the-coupon-that-took-the-total-with-it',
  'the-reminder-sent-four-times',
  'the-basket-that-held-012-items',
  'the-panel-that-just-appeared',
  'the-thumbnails-that-downloaded-the-poster',
  'the-box-that-lost-letters',
  'the-password-box-that-refused-paste',
  'the-display-name-that-ran-as-code',
  'the-debounce-that-never-waited',
  'the-polling-that-piled-up',
  'the-spinner-that-never-stopped',
  'the-export-that-printed-twenty-rows',
  'the-delete-that-said-it-failed',
  'the-new-message-that-dragged-the-page',
  'the-next-person-saw-your-orders',
  'the-test-that-could-not-fail',
  'the-menu-that-closed-on-the-way-to-it',
  'the-report-that-printed-one-page',
  'the-photo-component-that-hid-every-picture',
  'the-card-link-with-nothing-to-say',
  'the-name-field-that-froze-the-tab',
  'the-postcode-that-lost-its-zero',
  'the-focus-that-went-under-the-header',
  'the-city-nobody-could-pick',
  'the-february-with-no-bill',
  'the-form-that-emptied-itself',
  'the-save-button-that-did-nothing',
  'one-typo-took-the-whole-rule',
  'the-form-that-was-red-before-anyone-typed',
  'the-close-button-that-deleted-the-file',
  'the-half-ticked-box-that-showed-empty',
  'the-ticked-folder-that-opened-unticked',
  'the-locked-field-that-saved-as-blank',
  'the-banner-hidden-could-not-hide',
  'the-reply-box-that-never-shrank',
  'the-export-that-one-logo-broke',
  'the-photo-that-opened-instead-of-saving',
  'the-desk-map-with-no-desks',
  'the-preloads-nobody-pointed-at',
  'the-first-words-that-vanished',
  'the-menu-that-came-out-too-narrow',
  'the-setting-that-would-not-switch-off',
  'twice-as-fast-on-the-new-phone',
  'the-paste-that-brought-its-own-style',
  'the-kilo-and-a-half-that-became-one',
  'the-sign-in-link-that-sent-them-elsewhere',
  'the-date-that-arrived-as-text',
  'three-tens-that-did-not-make-thirty',
  'the-filter-that-kept-everything',
  'the-filters-that-saved-as-nothing',
  'the-method-a-copy-left-behind',
  'the-default-that-null-skipped',
  'the-video-that-kept-playing',
  'the-card-that-added-a-column',
  'the-names-the-spreadsheet-garbled',
  'the-chart-that-downloaded-black',
  'the-module-that-would-not-stream',
  'the-delete-button-only-admins-could-see',
  'the-page-view-nobody-had-seen',
  'the-rating-the-form-never-sent',
  'the-warning-button-nobody-could-read',
  'the-menu-that-opened-off-the-edge',
  'the-release-that-waited-for-an-old-tab',
  'the-customer-name-that-calculated',
  'the-menu-that-reordered-itself',
  'the-floor-plan-in-a-circle',
  'the-draft-lost-on-a-tab-switch',
  'the-name-that-stayed-taken',
  'the-hint-that-jumped-into-place',
  'the-refund-that-went-to-the-next-order',
  'the-year-that-was-valid-every-other-time',
  'the-error-reply-saved-as-data',
  'the-line-that-fell-off-the-card',
  'the-list-you-could-only-drag',
  'the-file-that-would-not-drop',
  'the-cache-that-slowed-the-start',
  'comments-load-and-the-line-jumps',
  'click-misses-after-zoom',
  'grey-hint-nobody-could-read',
  'install-button-that-never-came',
  'asked-before-saying-why',
  'chart-soft-on-sharp-screens',
  'french-read-as-english',
  'icon-link-with-no-name',
  'back-button-shows-sending',
  'enter-sends-while-composing',
  'long-article-never-counted-as-read',
  'names-with-accents-sort-last',
  'tax-column-does-not-add-up',
  'empty-cart-shows-a-zero',
  'capital-i-lost-its-dot',
  'amount-changes-when-scrolling',
  'placeholder-was-the-only-label',
  'invoice-prints-with-the-menu',
  'new-tab-blocked-after-await',
  'console-shows-a-later-value',
  'countdown-slows-in-a-hidden-tab',
  'long-task-names-no-script',
  'emoji-counts-as-eight',
  'button-submits-the-form',
  'modal-scrolls-page-behind',
  'point-one-plus-point-two',
  'input-numbers-join-as-text',
  'maximum-update-depth-exceeded',
  'numbers-sorted-as-text',
  'foreach-does-not-wait',
  'sticky-header-does-not-stick',
  'video-will-not-autoplay',
  'keyboard-covers-the-input',
  'theme-flashes-on-load',
  'input-loses-focus-every-key',
  'copy-button-does-nothing',
  'date-shows-a-day-early',
  'inp-long-tasks', 'this-four-rules', 'peak-end-loading-states', 'key-prop-identity', 'focus-visible-not-outline-none', 'flex-min-width-zero', 'microtasks-before-render', 'fetch-race-abort',
  'stale-closure-use-effect', 'local-storage-quota', 'eslint-flat-config', 'shadow-dom-encapsulation', 'focus-trap-modal',
  'bundle-analyzer-chunk', 'use-effect-runs-twice', 'aria-live-polite-errors', 'fake-loading-progress', 'font-loading-cls', 'filtered-after-the-top-results',
  'one-query-forgot-the-tenant',
  'agent-wrote-outside-its-folder',
  'the-cart-that-paid-the-shopper',
  'one-cached-variant-for-everyone',
  'the-button-that-only-worked-on-my-laptop',
  'the-sale-that-was-counted-twice',
  'the-weather-widget-that-paid-a-bill',
  'the-seat-that-sold-twice',
  'the-minute-the-price-list-expired',
  'the-invoice-one-number-down',
  'a-field-nobody-put-on-the-form',
  'the-signature-that-never-matched',
  'the-result-without-its-call',
  'the-lock-that-two-workers-held',
  'the-column-renamed-mid-deploy',
  'the-reminder-that-came-three-times',
  'the-save-that-came-back-old',
  'the-newer-address-that-lost',
  'the-worker-that-still-had-your-cookies',
  'the-labels-on-the-wrong-tickets',
  'the-token-that-opened-two-doors',
  'the-deploy-that-cut-requests-off',
  'the-link-preview-that-looked-inward',
  'the-order-nobody-shipped',
  'the-calls-that-ignored-the-proxy',
  'the-answer-that-arrived-all-at-once',
  'the-fix-that-trusted-everyone',
  'the-import-that-swapped-day-and-month',
  'the-health-check-that-restarted-everything',
  'the-admin-who-was-still-an-admin',
  'the-column-that-stopped-every-read',
  'the-pool-that-ran-dry',
  'the-message-that-stopped-the-queue',
  'the-second-call-nobody-answered',
  'only-the-new-pages-made-sense',
  'the-first-search-at-the-customer',
];

// Every story case is checked, a group at a time, so each group has its own time
// limit. One loop over the whole list outgrew the limit in WebKit at 96 cases.
const GROUPS = Array.from({ length: Math.ceil(STORY.length / 20) }, (_, i) => STORY.slice(i * 20, i * 20 + 20));

test('a case without story mode offers none and loads no script for it', async ({ page }) => {
  await page.goto('/closure-stale-state/');
  await expect(page.locator('#case-story-btn')).toHaveCount(0);
  await expect(page.locator('script[src*="story-mode"]')).toHaveCount(0);
});

GROUPS.forEach((group, i) => {
  test(`story cases offer story mode, group ${i + 1}`, async ({ page }) => {
    test.slow();
    for (const slug of group) {
      await page.goto(`/${slug}/`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#case-story-btn')).toBeVisible();
    }
  });

  test(`at 320 px no answer option runs past its card, group ${i + 1}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    test.slow();
    for (const slug of group) {
      await page.goto(`/${slug}/`, { waitUntil: 'domcontentloaded' });
      const wide = await page.locator('.case-check').evaluateAll((cards) =>
        cards.filter((c) => c.scrollWidth > c.clientWidth || c.getBoundingClientRect().right > innerWidth).map((c) => c.querySelector('.case-check__q')?.textContent));
      expect(wide, slug).toEqual([]);
    }
  });
});

test('keyboard: arrows step, a number jumps to a chapter, Escape returns to the text at that chapter', async ({ page }) => {
  await page.goto(PILOT, { waitUntil: 'networkidle' });
  const paras = await page.locator('section.case-chapter p').count();
  await page.locator('#case-story-btn').click();
  await expect(page.locator('.story__next')).toBeFocused();
  await expect(count(page)).toHaveText(/^1 \/ \d+$/);
  expect(page.url()).toContain('story=1');
  await page.keyboard.press('ArrowRight');
  await expect(count(page)).toHaveText(/^2 \//);
  await page.keyboard.press('ArrowLeft');
  await expect(count(page)).toHaveText(/^1 \//);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText(/^2 \//);
  await page.keyboard.press('6');
  await expect(page.locator('.story__head')).toHaveText('Finding the slow interaction');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.story')).toHaveJSProperty('open', false);
  await expect(page).not.toHaveURL(/story=/);
  await expect(page.locator('#case-story-btn')).toBeFocused();
  expect(await page.locator('section.case-chapter p').count()).toBe(paras);
  const top = await page.locator('[data-chapter="fe-depth"]').evaluate((e) => e.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(160);
});

test('tapping the right half goes forward and the left half goes back', async ({ page }) => {
  await play(page);
  const box = (await page.locator('.story__stage').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.85, box.y + 30);
  await expect(count(page)).toHaveText(/^2 \//);
  await page.mouse.click(box.x + box.width * 0.15, box.y + 30);
  await expect(count(page)).toHaveText(/^1 \//);
});

test('the live demo works inside the stage without moving the story on', async ({ page }) => {
  await play(page);
  while (!(await page.locator('.story__stage .case-demo').count())) await page.keyboard.press('ArrowRight');
  const at = await count(page).textContent();
  const fixed = page.locator('.story__stage .case-demo__btn[data-demo-state="fixed"]');
  await fixed.click();
  await expect(fixed).toHaveAttribute('aria-pressed', 'true');
  await expect(count(page)).toHaveText(at!);
});

test('?story=1 opens the player; the last beat leads to the next case', async ({ page }) => {
  await page.goto(`${PILOT}?story=1`);
  await expect(page.locator('dialog.story')).toHaveJSProperty('open', true);
  for (let k = 0; k < 40 && !(await page.locator('.story__done').count()); k++) await page.locator('.story__next').click();
  const next = page.locator('.story__done a');
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute('href', await page.locator('[data-case-continue-next]').getAttribute('href') as string);
});

test("Casey's voice: off by default, then plays the chapter clip with its line as the caption", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__played = [];
    HTMLMediaElement.prototype.play = function () { (window as any).__played.push(this.src); return Promise.resolve(); };
  });
  await play(page);
  const voice = page.locator('.story__voice');
  await expect(voice).toHaveAttribute('aria-pressed', 'false');
  const hint = await page.locator('.story__bubble').textContent();
  await voice.click();
  await expect(voice).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.story__bubble')).not.toHaveText(hint!);
  await expect(page.locator('.story__bubble')).toContainText('Tick the checkbox');
  expect(await page.evaluate(() => (window as any).__played)).toEqual([expect.stringMatching(/\/assets\/casey\/voice\/inp-long-tasks\/demo-junior\.mp3$/)]);
  await page.keyboard.press('2');
  await expect.poll(() => page.evaluate(() => (window as any).__played.length)).toBe(2);
  expect(await page.evaluate(() => localStorage.getItem('casebook-story-voice'))).toBe('1');
});

test('reduced motion cuts between beats', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await play(page);
  const durations = await page.locator('.story__beat').evaluate((e) => getComputedStyle(e).transitionDuration.split(',').map(parseFloat));
  expect(Math.max(...durations)).toBeLessThan(0.01);
});

test('axe: the story player has no WCAG 2.2 AA violations in light and dark', async ({ page }) => {
  await play(page);
  await page.addScriptTag({ content: axeSource });
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  const found: string[] = [];
  for (const theme of ['light', 'dark', 'high-contrast']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    for (const key of ['Home', '5']) {
      if (key === '5') await page.keyboard.press('5');
      const { violations } = await page.evaluate(() =>
        (window as any).axe.run(document.querySelector('dialog.story'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
      );
      for (const v of violations) for (const n of v.nodes.slice(0, 3)) found.push(`[${theme}] ${v.id}: ${n.target.join(' ')}`);
    }
  }
  expect(found, found.join('\n')).toEqual([]);
});
