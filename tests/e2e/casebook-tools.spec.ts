import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import tokens from '../../lib/tokens.js';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const fixture = (f: string) => path.join(__dirname, '..', 'fixtures', 'tools', f);
const { THEMES } = tokens;

test.use({ viewport: { width: 375, height: 812 } });

test('the top bar and the phone menu link the tools, marked current on a tool page', async ({ page }) => {
  await page.goto('/cases/');
  await expect(page.locator('#mobile-nav').getByRole('link', { name: 'Tools', includeHidden: true })).toHaveAttribute('href', '/tools/');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools/budget/');
  const nav = page.getByRole('navigation', { name: 'Casebook navigation' });
  await expect(nav.getByRole('button', { name: 'Fix a bug' })).toHaveAttribute('data-here', '');
  await expect(nav.getByRole('button', { name: 'Learn' })).not.toHaveAttribute('data-here', '');
  await expect(nav.getByRole('link', { name: /^Debugging tools/, includeHidden: true })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: /^Cases/, includeHidden: true })).not.toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#mobile-nav').getByRole('link', { name: 'Debugging tools', includeHidden: true })).toHaveAttribute('aria-current', 'page');
});

async function axeAllThemes(page: Page, scope = '.tool') {
  await page.evaluate(() => document.querySelectorAll('.tool details').forEach((d) => ((d as HTMLDetailsElement).open = true)));
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: axeSource });
  const found: string[] = [];
  for (const theme of THEMES) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    // Buttons fade their colours on a theme change; measure once that settles.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    const { violations } = await page.evaluate((s) =>
      (window as any).axe.run(document.querySelector(s), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }), scope);
    for (const v of violations) for (const n of v.nodes.slice(0, 3)) found.push(`[${theme}] ${v.id}: ${n.target.join(' ')}`);
  }
  expect(found, found.join('\n')).toEqual([]);
}

function offSite(page: Page) {
  const urls: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) urls.push(r.url()); });
  return urls;
}

test('Lighthouse explainer lists a real report in its own order, links cases, and sends nothing anywhere', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/lighthouse/');
  await page.setInputFiles('[data-file]', fixture('lighthouse-13.json'));
  await expect(page.locator('[data-status]')).toHaveText('Read the report: 36 findings across 5 categories.');
  const first = page.locator('.tool-section').first().locator('.tool-finding').first();
  await expect(first.locator('.tool-finding__title')).toHaveText('Render-blocking requests');
  await expect(first.locator('.tool-case a')).toHaveAttribute('href', '/critical-css-myth/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('axe explainer merges two pages, groups by component and shows failing HTML as text', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/axe/');
  await page.setInputFiles('[data-file]', fixture('axe-two-pages.json'));
  await expect(page.locator('[data-status]')).toHaveText('Read the results: 14 rules failed on 29 elements across 2 pages.');
  const links = page.locator('.tool-finding', { hasText: 'Links must have discernible text' });
  await links.locator('.tool-more > summary').first().click();
  await expect(links.locator('.tool-code').first()).toContainText('<a href="/');
  expect(await page.locator('.tool-out a[href="/"] img').count()).toBe(0);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('a paste that is not JSON, or the wrong report, gets a plain reason', async ({ page }) => {
  await page.goto('/tools/lighthouse/');
  await page.locator('.tool-paste > summary').click();
  await page.fill('[data-paste]', 'not json at all');
  await page.click('[data-read]');
  await expect(page.locator('[data-status]')).toContainText('it is not valid JSON');
  await page.setInputFiles('[data-file]', fixture('axe-two-pages.json'));
  await expect(page.locator('[data-status]')).toContainText('This is not a Lighthouse report');
  await expect(page.locator('[data-out]')).toBeHidden();
});

test('the sample buttons load the shipped samples', async ({ page }) => {
  await page.goto('/tools/axe/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toContainText('14 rules failed');
});

test('the file picker is reachable by keyboard and named', async ({ page }) => {
  await page.goto('/tools/lighthouse/');
  const input = page.locator('[data-file]');
  await expect(input).toHaveAccessibleName(/Choose a report or drop it here/);
  await input.focus();
  await expect(page.locator('.tool-drop')).toHaveCSS('outline-style', 'solid');
});

test('log explorer groups the sample, links cases and filters by text and time', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/logs/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Read the sample log: 1,929 entries in 11 groups, 796 of them errors.');
  await expect(page.locator('.tool-bar')).toHaveCount(24);
  await page.fill('[data-query]', 'dynamically imported');
  await expect(page.locator('[data-shown]')).toHaveText('Showing 1 of 11 groups: 71 entries.');
  await page.locator('.tool-row button').first().click();
  const dialog = page.locator('[data-dialog]');
  await expect(dialog.locator('.tool-case a')).toHaveAttribute('href', '/deploy-skew-chunk-404/');
  await expect(dialog.locator('a[href="/errors/#e-deploy-skew-chunk-404"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.fill('[data-query]', '');
  await page.selectOption('[data-when]', { index: 1 });
  await expect(page.locator('[data-shown]')).toContainText('Showing ');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  expect(urls).toEqual([]);
});

test('the log group list moves by arrow keys, past the rows drawn on screen', async ({ page }) => {
  await page.goto('/tools/logs/');
  const lines = Array.from({ length: 300 }, (_, i) => `2026-12-21T09:00:${String(i % 60).padStart(2, '0')}Z ERROR widget ${'abcdefghijklmnopqrstuvwxyz'[i % 26]}${'abcdefghijklmnopqrstuvwxyz'[Math.floor(i / 26) % 26]} failed`);
  await page.locator('.tool-paste > summary').click();
  await page.fill('[data-paste]', lines.join('\n'));
  await page.click('[data-read]');
  await expect(page.locator('[data-shown]')).toHaveText('Showing 300 of 300 groups: 300 entries.');
  expect(await page.locator('.tool-row').count()).toBeLessThan(60);
  await page.locator('.tool-row button').first().focus();
  await page.keyboard.press('End');
  await expect(page.locator('.tool-row:has(button:focus)')).toHaveAttribute('aria-posinset', '300');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.tool-row:has(button:focus)')).toHaveAttribute('aria-posinset', '299');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-dialog]')).toBeVisible();
});

test('log explorer passes axe in six themes, with a group open', async ({ page }) => {
  await page.goto('/tools/logs/');
  await page.click('[data-sample]');
  await expect(page.locator('.tool-row')).toHaveCount(11);
  await axeAllThemes(page);
  await page.locator('.tool-row button').first().click();
  await axeAllThemes(page, '[data-dialog]');
});

test('stack trace decoder maps the real Chrome sample back to the source line', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/stack/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Decoded 4 of 5 frames.');
  await expect(page.locator('.tool-frame__at').first()).toHaveText('cart.js:2:21');
  await expect(page.locator('.tool-src mark, mark.tool-src').first()).toContainText('return item.price.amount * item.quantity;');
  await expect(page.locator('.tool-out')).toContainText('No map for checkout.js.');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('HAR doctor finds the sample faults and downloads a copy with the secrets gone', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/har/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Read the HAR: 10 requests, 9 kinds of fault found.');
  await expect(page.locator('.tool-finding', { hasText: 'JavaScript files that returned 404' }).locator('.tool-case a')).toHaveAttribute('href', '/deploy-skew-chunk-404/');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-strip]')]);
  expect(download.suggestedFilename()).toBe('shop.redacted.har');
  const text = readFileSync(await download.path(), 'utf8');
  for (const s of ['demo_key_7f3a', 'demo-session-value-9b2', 'demo-refresh-value-c41', 'demo-password-not-real', 'eyJ']) expect(text).not.toContain(s);
  expect(JSON.parse(text).log.entries).toHaveLength(10);
  await expect(page.locator('[data-strip-status]')).toContainText('Downloaded. Removed ');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('stacking explainer: the sample menu is trapped by its toolbar, and the browser agrees', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/stacking/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText(/^Found \d+ stacking contexts\.$/);
  const verdict = page.locator('[data-verdict]');
  await expect(verdict).toContainText('#menu paints below #card.');
  await expect(verdict).toContainText('header.toolbar, which is a stacking context');
  await expect(verdict).toContainText('The preview agrees: where they overlap, the browser draws #card on top.');
  await expect(verdict.locator('.tool-case a')).toHaveAttribute('href', '/dropdown-z-index-war/');
  await expect(page.locator('iframe.tool-preview')).toHaveAttribute('sandbox', 'allow-scripts');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('pasted code cannot run scripts, load from the network or reach this page', async ({ page }) => {
  const reached: string[] = [];
  const blocked: string[] = [];
  await page.route('https://shop.example/**', (route) => { reached.push(route.request().url()); return route.abort(); });
  page.on('requestfailed', (r) => { if (r.url().startsWith('https://shop.example/')) blocked.push(r.failure()?.errorText ?? ''); });
  await page.goto('/tools/stacking/');
  await page.fill('[data-html]', '<img src="https://shop.example/pixel.png" alt="x"><link rel="stylesheet" href="https://shop.example/a.css"><meta http-equiv="refresh" content="0;url=https://shop.example/"><script>parent.document.title = "owned"; fetch("https://shop.example/beacon");</script><p id="p" onclick="alert(1)" style="background:url(https://shop.example/bg.png)">Hi</p>');
  await page.fill('[data-css]', '@import url("https://shop.example/b.css"); @font-face { font-family: x; src: url(https://shop.example/f.woff2); } p { font-family: x; }');
  await page.click('[data-go]');
  await expect(page.locator('[data-status]')).toHaveText(/^Found \d+ stacking contexts?\.$/);
  await page.frameLocator('iframe.tool-preview').locator('#p').click();
  await page.waitForTimeout(500);
  expect(await page.title()).not.toBe('owned');
  // Chromium reports a request the frame's CSP blocked as failed with "csp"; none reach the network.
  expect(reached).toEqual([]);
  expect(blocked.every((e) => e === 'csp')).toBe(true);
});

test('overflow finder: the sample dashboard at three widths, culprits named with their case', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/overflow/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Found overflow at 2 of 3 widths.');
  const at320 = page.locator('section', { has: page.locator('h2', { hasText: 'At 320 pixels wide' }) });
  await expect(at320.locator('p').first()).toHaveText(/^The page scrolls sideways by 292 pixels\. \d+ elements reach past the edge\.$/);
  for (const label of ['img.chart', 'h1.title', 'p.name', 'span.url']) await expect(at320.locator('.tool-finding__title', { hasText: label })).toHaveCount(1);
  await expect(at320.locator('.tool-finding', { hasText: 'p.name' }).locator('.tool-why')).toContainText('flex items start at min-width: auto.');
  await expect(at320.locator('.tool-finding', { hasText: 'p.name' }).locator('.tool-why')).toContainText('white-space: nowrap keeps the text on one line');
  for (const label of ['h1.title', 'span.url']) await expect(at320.locator('.tool-finding', { hasText: label }).locator('.tool-why')).toContainText('Add overflow-wrap: anywhere so it can break');
  await expect(at320.locator('.tool-finding', { hasText: 'p.name' }).locator('.tool-case a')).toHaveAttribute('href', '/flex-min-width-zero/');
  await expect(at320.locator('.tool-finding', { hasText: 'span.url' }).locator('.tool-case a')).toHaveAttribute('href', '/grid-auto-fr-trap/');
  const at768 = page.locator('section', { has: page.locator('h2', { hasText: 'At 768 pixels wide' }) });
  await expect(at768.locator('p').first()).toHaveText('The page does not scroll sideways.');
  await expect(page.locator('iframe.tool-preview')).toHaveCount(3);
  // A second run renders its frames below the first run's results, off screen.
  await page.click('[data-go]');
  await expect(page.locator('[data-status]')).toHaveText('Found overflow at 2 of 3 widths.');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('worst-case generator: thirteen versions of the sample, copied and downloaded whole', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/fixtures/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('Built 13 worst-case versions.');
  await expect(page.locator('.tool-finding__title').nth(11)).toHaveText('40 items');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-download]')]);
  expect(download.suggestedFilename()).toBe('worst-cases.json');
  const all = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(Object.keys(all)).toHaveLength(13);
  expect(all['40 items']).toHaveLength(40);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('predict the output: a wrong order is marked, the run is real, and nothing leaves the page', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/predict/');
  await page.locator('[data-topic]').selectOption('event-loop');
  for (const line of ['end', 'start', 'timeout']) await page.locator('[data-pool] button', { hasText: new RegExp(`^${line}$`) }).click();
  await expect(page.locator('[data-status]')).toContainText('Your order: “end”, “start”, “timeout”.');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-verdict]')).toHaveText('Not quite: 2 of 3 in order');
  await expect(page.locator('[data-verdict]')).toBeFocused();
  await expect(page.locator('[data-ran]')).toHaveText('Run in a Web Worker in this browser.');
  await expect(page.locator('[data-compare] .is-off')).toContainText('Out of place');
  await expect(page.locator('[data-compare] tr').first()).toContainText('Can stay');
  await expect(page.locator('.tool-case a')).toHaveAttribute('href', '/event-loop-one-thread/');
  expect(await page.evaluate(() => localStorage.getItem('casebook-predict-v1'))).toBe('{"v":1,"done":{"event-loop-01":false}}');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('accessible name inspector: the sample invoices page, each problem named with its rule', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/names/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('19 elements listed. 8 problems found.');
  const findings = page.locator('[data-findings] .tool-finding');
  await expect(findings.locator('.tool-finding__title')).toHaveText([
    'Controls with no name (2)', 'Images with no alt attribute (1)', 'aria-labelledby points at an id that is not there (1)',
    'The visible label is not in the name (1)', 'Several controls share one name (2)', 'Named only by placeholder (1)',
  ]);
  await expect(findings.nth(0).locator('.tool-case a')).toHaveAttribute('href', '/testing-library-user-first/');
  await expect(findings.nth(1).locator('.tool-case a')).toHaveAttribute('href', '/alt-text-decorative/');
  await expect(findings.nth(2)).toContainText('nav is missing #nav-title.');
  await expect(page.locator('[data-list]')).toContainText('"Search invoices" from placeholder');
  await expect(page.locator('[data-findings] .tool-note', { hasText: /^Rule: \.$/ })).toHaveCount(0);
  await expect(page.locator('iframe.tool-preview')).toHaveAttribute('sandbox', 'allow-scripts');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('focus order view: the sample form in Tab order, numbered on the preview', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/focus/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-status]')).toHaveText('10 Tab stops. 7 problems found.');
  const findings = page.locator('[data-findings] .tool-finding');
  await expect(findings.locator('.tool-finding__title')).toHaveText([
    'Positive tabindex (1)', 'Focus moves against the reading order (3)', 'Focus lands on something nobody can see (1)',
    'Focusable inside aria-hidden (1)', 'Scroll containers reached only in some browsers (1)',
  ]);
  await expect(findings.nth(2).locator('.tool-case a')).toHaveAttribute('href', '/screen-reader-only-class/');
  await expect(findings.nth(3).locator('.tool-case a')).toHaveAttribute('href', '/inert-background/');
  await expect(page.locator('[data-order] li').first()).toContainText('1 button "Save changes"');
  await expect(page.locator('[data-order] li').nth(6)).toContainText('ring drawn by span.track');
  await expect(page.locator('[data-skipped]')).toContainText('button "Delete account": disabled.');
  await expect(page.frameLocator('iframe.tool-preview').locator('[aria-hidden="true"] > span')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('cascade calculator: the sample chip, each property decided by its step, and the browser agrees', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/cascade/');
  await page.click('[data-sample]');
  await expect(page.locator('[data-target]')).toHaveValue('#paid');
  await expect(page.locator('[data-status]')).toHaveText('10 property groups for button#paid.chip.chip--success. The browser agrees with every winner it could check.');
  const verdict = page.locator('[data-verdict]');
  await expect(verdict).toContainText('For !important the order is reversed: layer library comes earlier than layer app, so it wins.');
  await expect(verdict).toContainText('Loses on layer order: styles in no layer beat every layer, layer library included.');
  await expect(verdict).toContainText('Loses on specificity: (0, 2, 1) beats (0, 1, 0).');
  await expect(verdict).toContainText('Loses to the style attribute');
  await expect(verdict.locator('.tool-note', { hasText: /^Rule: \.$/ })).toHaveCount(0);
  await expect(verdict.locator('.tool-case a').first()).toHaveAttribute('href', '/cascade-layers-important/');
  await expect(page.locator('[data-layers] li')).toHaveText(['reset', 'library', 'app', 'Styles in no layer']);
  await expect(page.locator('[data-selectors]')).toContainText(':where(.toolbar): (0, 0, 0), where');
  await page.fill('[data-target]', 'p[');
  await page.click('[data-go]');
  await expect(page.locator('[data-status]')).toContainText('Could not pick the element: p[ is not a valid selector.');
  await page.fill('[data-target]', '#paid');
  await page.click('[data-go]');
  await expect(page.locator('[data-status]')).toContainText('The browser agrees');
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('security headers check: the sample site is read in order, each fault links its case, and the builder writes a strict CSP', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/headers/');
  await page.locator('[data-sample]').click();
  await expect(page.locator('[data-status]')).toHaveText('Checked 10 headers from the 200 response: 8 to fix and 6 worth checking.');
  await expect(page.locator('[data-findings] .tool-finding__title').first()).toHaveText("'unsafe-inline' lets any inline script run");
  await expect(page.locator('[data-findings] .tool-case a').first()).toHaveAttribute('href', '/csp-inline-script/');
  await expect(page.locator('[data-policy]')).toContainText("script-src 'nonce-{RANDOM}' 'strict-dynamic'; object-src 'none'; base-uri 'none';");
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('bundle stats: the webpack sample names the big chunk, the duplicate package and the whole-library imports', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/bundle/');
  await page.getByRole('button', { name: 'Try a webpack sample' }).click();
  await expect(page.locator('.tool-status').first()).toHaveText('Read the webpack 5.104.1 report: 3 chunks, 42 modules, 4 kinds of finding.');
  await expect(page.locator('[data-findings] .tool-finding__title')).toHaveText(['1 chunk over 200 KB', '1 package ships more than once', 'One or two imports bring in a whole library', 'Files kept although nothing from them is used']);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('error lookup: a pasted browser message finds the case that explains it', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/errors/');
  await page.fill('[data-paste]', "Uncaught ReferenceError: Cannot access 'count' before initialization");
  await page.locator('[data-find]').click();
  await expect(page.locator('[data-status]')).toHaveText('1 match.');
  await expect(page.locator('[data-results] a').first()).toHaveAttribute('href', '/temporal-dead-zone-hooks/');
  await axeAllThemes(page, '[data-tool]');
  expect(urls).toEqual([]);
});

test('trace explainer: the sample tap is split in three parts, each finding links its case, and nothing leaves the page', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/trace/');
  await page.getByRole('button', { name: 'Try a sample trace' }).click();
  await expect(page.locator('[data-status]')).toHaveText('Read the trace: 2 interactions, 4 long tasks, 5 kinds of finding.');
  await expect(page.locator('[data-findings] .tool-finding__title')).toHaveText(['1 slow interaction, the slowest 322 ms', '4 long tasks, 338 ms of blocking time', 'Scripts from 1 other origin ran in long tasks', '601 forced reflows, 14.5 ms', 'CLS 0.1215, from 1 shift']);
  await expect(page.locator('[data-findings] .tool-case a').first()).toHaveAttribute('href', '/inp-long-tasks/');
  const tap = page.locator('[data-interactions] .tool-finding').first();
  await expect(tap.locator('.tool-finding__title')).toHaveText('Tap or click at 1.76 s: 322 ms');
  await expect(tap.locator('.tool-facts dd').nth(0)).toHaveText('93 ms');
  await expect(tap).toContainText('onAddClick');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('trace explainer: another report gets a plain reason', async ({ page }) => {
  await page.goto('/tools/trace/');
  await page.setInputFiles('[data-file]', fixture('lighthouse-13.json'));
  await expect(page.locator('[data-status]')).toContainText('This is not a performance trace');
  await expect(page.locator('[data-out]')).toBeHidden();
});

test('image markup: the default layout gets a picture with sizes in order, and a small file is flagged', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/images/');
  await expect(page.locator('[data-status]')).toHaveText('9 widths, nothing to check.');
  const html = page.locator('[data-html]');
  await expect(html).toContainText('<picture>');
  await expect(html).toContainText('sizes="(min-width: 1200px) 560px, (min-width: 768px) calc(50vw - 24px), calc(100vw - 32px)"');
  await expect(html).toContainText('fetchpriority="high"');
  await page.fill('[data-width]', '900');
  await expect(page.locator('[data-warnings] .tool-finding__title')).toHaveText(['Your largest file is too small for the sharpest screens']);
  await page.getByRole('button', { name: 'Add a breakpoint' }).click();
  await expect(page.locator('[data-rule]')).toHaveCount(4);
  await page.getByRole('button', { name: /Remove the breakpoint at 1520 px/ }).click();
  await expect(page.locator('[data-rule]')).toHaveCount(3);
  await page.locator('[data-lcp]').uncheck();
  await expect(html).toContainText('loading="lazy"');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('font fallback: the site font against a local fallback, and the overrides make the preview match', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/fonts/');
  await page.getByRole('button', { name: "Try this site's font" }).click();
  await expect(page.locator('[data-status]')).toContainText('Measured plus-jakarta-sans-latin.woff2 against');
  await expect(page.locator('[data-css]')).toContainText('font-family: "Plus Jakarta Sans Fallback";');
  await expect(page.locator('[data-css]')).toContainText(/size-adjust: \d+(\.\d+)?%;/);
  expect(Number(await page.locator('[data-out]').getAttribute('data-after'))).toBeLessThanOrEqual(2);
  await expect(page.locator('.font-proof')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('font fallback: a file that is not a font gets a plain reason', async ({ page }) => {
  await page.goto('/tools/fonts/');
  await page.setInputFiles('[data-file]', fixture('stack-chrome.txt'));
  await expect(page.locator('[data-status]')).toHaveText('Could not read stack-chrome.txt: this browser could not load it as a font. Use a WOFF2, WOFF, TTF or OTF file.');
});

test('pseudo-locale tester: the Polish sample is missing two plural forms, and the English one becomes en-XA and ar-XB', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/pseudo/');
  await page.getByRole('button', { name: 'Try a Polish file' }).click();
  await expect(page.locator('[data-status]')).toHaveText('Read 6 messages: 3 problems.');
  await expect(page.locator('[data-findings] .tool-finding__title')).toHaveText(['1 message does not parse', '1 plural leaves out forms Polish needs', '1 select has no other option']);
  await expect(page.locator('[data-findings] .tool-case a').first()).toHaveAttribute('href', '/icu-plurals-polish/');
  await expect(page.locator('[data-plurals] tr', { hasText: '22' }).first()).toContainText('few, so other');
  await page.getByRole('button', { name: 'Try an English file' }).click();
  await expect(page.locator('[data-pseudo]')).toContainText('"title": "[Ýöûŕ ƀåšķéţ');
  await page.selectOption('[data-mode]', 'ar-XB');
  await page.click('[data-go]');
  await expect(page.locator('[data-preview]')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('rendering picker: the book example ranks islands first, a close call is flagged, and the link keeps the matrix', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/rendering/');
  const status = page.locator('[data-status]');
  await expect(status).toHaveText('static pages + islands comes first with 3.80, but a 0.036 change in team familiarity would change that.');
  await expect(page.locator('[data-rank] li b')).toHaveText(['1. static pages + islands', '2. SSR with hydration', '3. client-side SPA', '4. server components']);
  await expect(page.locator('[data-flips] li').first()).toHaveText('Raise team familiarity from 0.25 to 0.29 (+0.036), and client-side SPA comes first.');
  await page.getByLabel('Weight').nth(1).fill('0.4');
  await expect(page.locator('[data-rank] li b').first()).toHaveText('1. client-side SPA');
  await expect(page.locator('[data-md]')).toContainText('| client-side SPA | 2 | 5 | 2 | 5 | 5 | 3.83 |');
  const href = page.url();
  await page.goto('about:blank');
  await page.goto(href);
  await expect(page.locator('[data-rank] li b').first()).toHaveText('1. client-side SPA');
  await page.getByRole('button', { name: 'Add an option' }).click();
  await expect(page.locator('.decide-option')).toHaveCount(5);
  await page.getByRole('button', { name: 'Remove option 5' }).click();
  await page.getByRole('button', { name: "Start again from the book's example" }).click();
  await expect(page.locator('[data-rank] li b').first()).toHaveText('1. static pages + islands');
  await expect(page.locator('caption').first()).toContainText('chapter 26');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('state sorter: the book example sorts as chapter 42 does, and an answer moves a piece to another kind', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/state/');
  await expect(page.locator('[data-status]')).toHaveText('7 pieces of state: 1 server cache, 1 URL, 1 form draft, 1 global client, 1 local UI, 2 derived.');
  await expect(page.locator('[data-result] .tool-finding__title')).toHaveText(['server cache: query cache', 'URL: router', 'form draft: the form until submit', 'global client: one app store', 'local UI: the component that renders it', 'derived: nobody: compute it in a selector', 'derived: nobody: compute it in a selector']);
  await expect(page.locator('[data-result="1"] .tool-note')).toHaveText('Other parts of the app read it: share the one owner, not a copy.');
  const hovered = page.locator('[data-row="4"]');
  await hovered.getByLabel('Can it be worked out from other state you already have?').check();
  await expect(hovered.locator('.tool-finding__title')).toHaveText('derived: nobody: compute it in a selector');
  await expect(hovered.locator('.tool-case a')).toHaveAttribute('href', '/derived-state-anti-pattern/');
  await expect(page.locator('[data-md]')).toContainText('| hovered row | derived | nobody: compute it in a selector |');
  await page.getByRole('button', { name: 'Clear the list' }).click();
  await expect(page.locator('[data-row]')).toHaveCount(1);
  await page.getByLabel('What is it?').fill('selected | row');
  await page.getByLabel('Should a shared link, a reload or the Back button bring it back?').check();
  await expect(page.locator('[data-md]')).toContainText('| selected \\| row | URL | router |');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('budget builder: starts empty, four budgets write four medians, desktop adds the preset, and loose budgets are flagged', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/budget/');
  await expect(page.locator('[data-status]')).toHaveText('No budgets yet. Fill in at least one; an empty field is skipped.');
  await expect(page.getByLabel('Largest Contentful Paint, ms')).toHaveValue('');
  await page.getByLabel('Largest Contentful Paint, ms').fill('2500');
  await page.getByLabel('Cumulative Layout Shift').fill('0.1');
  await page.getByLabel('Script').fill('200');
  await page.getByLabel('CSS').fill('100');
  await page.getByLabel('Runs per page').selectOption('5');
  await expect(page.locator('[data-status]')).toHaveText('4 budgets on 1 page, 5 runs each.');
  const json = async () => JSON.parse(await page.locator('[data-json]').textContent() as string);
  expect((await json()).ci.assert.assertions['resource-summary:script:size']).toEqual(['error', { maxNumericValue: 204800, aggregationMethod: 'median' }]);
  await expect(page.locator('[data-throttle]')).toContainText('150 ms round trips');
  await page.getByLabel('A desktop').check();
  expect((await json()).ci.collect.settings).toEqual({ preset: 'desktop' });
  await page.getByLabel('Largest Contentful Paint, ms').fill('4000');
  await page.getByLabel('Runs per page').selectOption('1');
  await page.getByLabel('Pages to test, one address per line').fill('http://localhost:8080/\n/pricing');
  await expect(page.locator('[data-warnings] li')).toHaveCount(3);
  await expect(page.locator('[data-warnings] li').first()).toContainText('/pricing is not a full address');
  await expect(page.locator('[data-status]')).toHaveText('4 budgets on 2 pages, 1 run each, 3 worth a second look.');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download lighthouserc.json' }).click();
  expect((await download).suggestedFilename()).toBe('lighthouserc.json');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('ADR builder: the picker hands over its ranking, the draft survives a reload, and the file is named for the record', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/rendering/');
  await page.getByRole('link', { name: 'Write the decision record' }).click();
  await expect(page).toHaveURL(/\/tools\/adr\/$/);
  await expect(page.locator('[data-status]')).toHaveText('Filled the options from your matrix. 5 things a reviewer will ask about.');
  await expect(page.locator('[data-k="name"]')).toHaveCount(4);
  await expect(page.getByLabel('The decision, in a few words')).toHaveValue('static pages + islands');
  await expect(page.locator('[data-md]')).toContainText('| static pages + islands |  | weighted score 3.80 |  |  |');
  await expect(page.locator('[data-gaps] li').nth(1)).toHaveText('None of the options is keeping what you have. Add it, so the cost of changing is on the table.');
  await page.getByLabel('Number', { exact: true }).fill('15');
  await page.getByLabel('Context: the forces at play, with numbers').fill('Pages feel slow.');
  await expect(page.locator('[data-gaps] li').first()).toContainText('The context has no numbers');
  await page.reload();
  await expect(page.getByLabel('Number', { exact: true })).toHaveValue('15');
  await expect(page.locator('[data-md]')).toContainText('# ADR 0015: static pages + islands');
  await page.getByLabel('Status').selectOption('superseded');
  await expect(page.getByLabel('Superseded by ADR number')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the file' }).click();
  expect((await download).suggestedFilename()).toBe('0015-static-pages-islands.md');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  await page.getByRole('button', { name: 'Clear the form' }).click();
  await expect(page.getByLabel('Number', { exact: true })).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('casebook-adr-draft-v1'))).not.toContain('"num":"15"');
  expect(urls).toEqual([]);
});

test('converters: each sample converts, notes link their cases, and the SVG preview is sandboxed', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/convert/');
  const status = (t: string) => page.locator(`[data-status="${t}"]`);
  const out = (t: string) => page.locator(`[data-out="${t}"]`);
  await page.getByRole('button', { name: 'Try a sample token' }).click();
  await expect(status('jwt')).toHaveText('Decoded: HS256, expired 2025-12-24 at 01:00:00 UTC.');
  await expect(out('jwt').locator('pre').nth(1)).toContainText('"name": "Ana Silva"');
  await expect(out('jwt').locator('.tool-case a')).toHaveAttribute('href', '/oauth-pkce-spa-session/');
  await page.getByRole('button', { name: 'Try a sample command' }).click();
  await expect(status('curl')).toHaveText('Wrote the fetch call, with 4 notes.');
  await expect(out('curl').locator('pre')).toContainText('credentials: "include"');
  await expect(out('curl').locator('pre')).not.toContainText('sec-fetch-mode');
  await expect(out('curl').locator('.tool-case a')).toHaveCount(2);
  await expect(out('curl').locator('.tool-case a').last()).toHaveAttribute('href', '/cors-preflight-cost/');
  await page.getByRole('button', { name: 'Try two sample responses' }).click();
  await expect(status('diff')).toHaveText('4 differences: 1 added, 1 removed, 1 changed, 1 changed type.');
  await expect(out('diff').locator('tbody th')).toHaveText(['$.name', '$.price', '$.tags[1]', '$.stock.warehouse']);
  await page.getByRole('button', { name: 'Try a sample response' }).click();
  await expect(status('types')).toHaveText('Wrote 2 types.');
  await expect(out('types').locator('pre')).toContainText('preorder?: boolean;');
  await page.getByLabel('Name of the top type').fill('Plant');
  await expect(out('types').locator('pre')).toContainText('export interface Plant {');
  await page.getByRole('button', { name: 'Try a sample form' }).click();
  await expect(status('jsx')).toHaveText('Converted to JSX, with 3 notes.');
  await expect(out('jsx').locator('pre')).toContainText('<input id="email" type="email" defaultValue="ana@example.com" autoComplete="email" required />');
  await expect(out('jsx').locator('pre')).toContainText('style={{ marginTop: "8px", fontWeight: "600" }}');
  await page.getByRole('button', { name: 'Try an exported icon' }).click();
  await expect(status('svg')).toHaveText(/^Cleaned: \d+ bytes to \d+ bytes\.$/);
  await expect(out('svg').locator('pre')).toHaveText('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 2 L22 22 H2 Z" fill="currentColor"/></svg>');
  await expect(out('svg').locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts');
  await page.getByLabel('SVG markup').fill('<svg><path></svg>');
  await expect(status('svg')).toContainText('This is not well-formed SVG');
  await page.getByLabel('A curl command').fill('wget https://x.test/');
  await expect(status('curl')).toHaveText('Paste a command that starts with curl.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('export cleaner: the sample loses its trackers and inline code, and lists what needs a person', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/sanitize/');
  await page.getByRole('button', { name: 'Try a sample export' }).click();
  const status = page.locator('[data-status]');
  await expect(status).toHaveText(/^Removed or fixed 10 things, and 5 things need you\. [\d.]+ (KB|bytes) in, [\d.]+ (KB|bytes) out\.$/);
  await expect(page.locator('[data-fixed]')).toContainText('Removed 4 trackers: Google Tag Manager, Hotjar, the Meta Pixel.');
  await expect(page.locator('[data-fixed] .tool-case a').first()).toHaveAttribute('href', '/defer-third-party/');
  const code = page.locator('[data-code]');
  for (const gone of ['googletagmanager', 'hotjar', 'facebook.com/tr', 'onclick', 'onsubmit', 'javascript:', 'toggleMenu']) await expect(code).not.toContainText(gone);
  for (const kept of ['application/ld+json', '/js/site.js', '<meta name="viewport" content="width=device-width, initial-scale=1">']) await expect(code).toContainText(kept);
  await expect(page.locator('[data-left]')).toContainText('1 image with no alt: images/monstera.jpg.');
  await expect(page.locator('[data-left]')).toContainText('1 form field with no label: email.');
  await page.getByLabel('Every other script').check();
  await expect(status).toHaveText(/^Removed or fixed 11 things/);
  await expect(code).not.toContainText('/js/site.js');
  await page.getByRole('button', { name: 'Preview it' }).click();
  await expect(page.locator('[data-preview] iframe')).toHaveAttribute('sandbox', 'allow-scripts');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download cleaned.html' }).click();
  expect((await download).suggestedFilename()).toBe('cleaned.html');
  await page.getByText('Or paste it').click();
  await page.getByLabel('Paste the HTML file').fill('just some words');
  await page.getByRole('button', { name: 'Read what I pasted' }).click();
  await expect(status).toHaveText('Could not read the pasted text: this does not look like HTML.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('spot the bug: daily number, three tries, reveal, share, and the archive', async ({ page, context }) => {
  const urls = offSite(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.setFixedTime(new Date(2026, 11, 26, 9));
  await page.goto('/tools/spot/');
  await expect(page.locator('[data-title]')).toHaveText("Today's bug, number 3");
  await expect(page.locator('[data-line]')).toHaveCount(4);
  await page.getByRole('button', { name: /^Line 2:/ }).click();
  await expect(page.locator('[data-status]')).toHaveText('Not line 2. 2 tries left.');
  await expect(page.getByRole('button', { name: /^Line 2:/ })).toHaveAttribute('aria-disabled', '');
  await page.getByRole('button', { name: /^Line 3:/ }).click();
  await expect(page.locator('[data-status]')).toHaveText('Found it on try 2 of 3.');
  await expect(page.locator('[data-reveal]')).toContainText('Compute it during render');
  await expect(page.locator('[data-reveal] a').first()).toHaveAttribute('href', '/derived-state-anti-pattern/');
  await expect(page.locator('.spot-share')).toHaveText(/^Spot the bug #3: .+\nFound it on try 2 of 3 🟥🟩\nhttp:\/\/[^/]+\/tools\/spot\/$/);
  await page.evaluate(() => { delete (navigator as any).share; });
  await page.getByRole('button', { name: 'Share your result' }).click();
  await expect(page.locator('[data-shared]')).toHaveText('Copied your result.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).not.toContain('filteredItems');
  await expect(page.locator('[data-archive] li').nth(2)).toHaveText(/^3\. .+, found$/);
  await page.reload();
  await expect(page.locator('[data-status]')).toHaveText('Found it on try 2 of 3.');
  await page.getByRole('link', { name: 'Play puzzle 1' }).click();
  await expect(page.locator('[data-title]')).toHaveText('Puzzle 1 of 21');
  await expect(page.locator('[data-archive] [aria-current]')).toHaveText('Puzzle 1');
  for (const n of [1, 2, 3]) await page.getByRole('button', { name: new RegExp(`^Line ${n}:`) }).click();
  await expect(page.locator('[data-status]')).toHaveText('Not this time. The bug is on line 5.');
  await expect(page.locator('.is-answer')).toHaveCount(1);
  await expect(page.locator('.spot-share')).toContainText('Missed it in 3 tries 🟥🟥🟥');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});

test('overflow detective: the bookmarklet finds the culprit on a live page and clears up after itself', async ({ page }) => {
  const urls = offSite(page);
  await page.goto('/tools/overflow/');
  const link = page.getByRole('link', { name: 'Overflow Detective' });
  const href = await link.getAttribute('href');
  expect(href).toMatch(/^javascript:/);
  await link.click();
  await expect(page.locator('#casebook-overflow')).toContainText('No sideways scroll at 375px wide.');
  await page.locator('#casebook-overflow').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('#casebook-overflow')).toHaveCount(0);
  await axeAllThemes(page);
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><div class="row"><pre class="log" style="white-space:pre;margin:0">GET /api/v2/orders?status=open&amp;page=1&amp;limit=100&amp;sort=created 200</pre></div><p style="outline:1px solid">fine</p></body>');
  await page.evaluate(decodeURIComponent(href!.slice(11)));
  const box = page.locator('#casebook-overflow');
  await expect(box).toContainText(/The page scrolls \d+px sideways at 375px wide\. Outlined: 1\./);
  await expect(box).toContainText('past the edge: div.row > pre.log. white-space: nowrap keeps it on one line.');
  expect(await page.locator('pre.log').evaluate((el) => el.style.outline)).toContain('dashed');
  await page.evaluate(decodeURIComponent(href!.slice(11)));
  await expect(box).toHaveCount(0);
  expect(await page.locator('pre.log').evaluate((el) => el.style.outline)).toBe('');
  expect(urls).toEqual([]);
});

test('skills: both skill files are served as text with front matter, and the reviewer links 20 live cases', async ({ page, request }) => {
  const urls = offSite(page);
  await page.goto('/tools/skills/');
  await expect(page.locator('[aria-labelledby="sk-review"] details li')).toHaveCount(20);
  const review = await (await request.get('/tools/skills/casebook-review/SKILL.md')).text();
  expect(review.startsWith('---\nname: casebook-review\ndescription: ')).toBe(true);
  const links = [...review.matchAll(/Case: https:\/\/frontendcasebook\.com\/([a-z0-9-]+)\//g)].map((m) => m[1]);
  expect(links).toHaveLength(20);
  for (const slug of links.slice(0, 3)) expect((await request.get(`/${slug}/`)).ok()).toBe(true);
  const coach = await (await request.get('/tools/skills/debug-coach/SKILL.md')).text();
  expect(coach.startsWith('---\nname: debug-coach\ndescription: ')).toBe(true);
  expect(coach).toContain('https://frontendcasebook.com/debug-coach-socratic/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await axeAllThemes(page);
  expect(urls).toEqual([]);
});
