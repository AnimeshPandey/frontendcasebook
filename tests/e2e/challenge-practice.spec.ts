import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import tokens from '../../lib/tokens.js';

const PAGE = '/challenges/departure-board/practice/';
const DIR = path.join(__dirname, '../../src/challenges/departure-board/practice');
const read = (f: string) => fs.readFileSync(path.join(DIR, f), 'utf8');
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { THEMES } = tokens;
const RUNG = { scoreboard: 0, lift: 1, ticket: 2, broken: 3 };
const MOVE_5 = 'fold.finished.then(() => { el.textContent = next; }, () => {});';

async function check(page: Page, rung: keyof typeof RUNG | number, code?: string) {
  const block = page.locator('[data-practice]').nth(typeof rung === 'number' ? rung : RUNG[rung]);
  if (await block.getByRole('button', { name: 'Try it here' }).isVisible()) {
    await block.getByRole('button', { name: 'Try it here' }).click();
    await expect(block.locator('.cm-content')).toBeVisible();
  }
  if (code !== undefined) {
    await block.locator('.cm-content').click();
    // CodeMirror binds select-all to Cmd on any iPhone, whatever the host.
    const apple = await page.evaluate(() => /Mac/.test(navigator.platform) || /Mobile\/\w+/.test(navigator.userAgent));
    await page.keyboard.press(apple ? 'Meta+a' : 'Control+a');
    await page.keyboard.insertText(code);
  }
  await block.getByRole('button', { name: 'Run the checks' }).click();
  await expect(block.getByRole('status')).toContainText('checks passed', { timeout: 120_000 });
  const rows = await block.locator('.ch-results li').evaluateAll((lis) => lis.map((li) => [li.querySelector('code')!.textContent, li.classList.contains('is-passed')]));
  return { failed: rows.filter(([, pass]) => !pass).map(([id]) => id), all: rows.length };
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto(PAGE);
});

test('the full example passes every check, and the broken one fails only the two the page says', async ({ page }) => {
  expect(await check(page, 'scoreboard')).toEqual({ failed: [], all: 5 });
  expect(await check(page, 'broken')).toEqual({ failed: ['overlap', 'oneAtATime'], all: 5 });
});

test('the lift fails until move 5 is written, in the ways its table says', async ({ page }) => {
  const lift = read('lift/show.js');
  const without = lift.replace(/ *\/\/ 5\..*\n/, '');
  expect(await check(page, 'lift')).toEqual({ failed: ['lands', 'overlap'], all: 5 });
  expect((await check(page, 'lift', without.replace('});\n}', '});\n  el.textContent = next;\n}'))).failed).toContain('waits');
  expect((await check(page, 'lift', without.replace('});\n}', '});\n  setTimeout(() => { el.textContent = next; }, 300);\n}'))).failed).toEqual(['overlap']);
  expect(await check(page, 'lift', without.replace('});\n}', `});\n  ${MOVE_5}\n}`))).toEqual({ failed: [], all: 5 });
  const preview = page.locator('[data-practice]').nth(RUNG.lift).frameLocator('.ch-practice__screen iframe');
  await preview.getByRole('button', { name: 'Send the lift to 9' }).click();
  await page.waitForTimeout(700);
  await expect(preview.locator('[data-now]')).toHaveText('3');
  await expect(preview.locator('[data-now]')).toHaveText('9', { timeout: 5_000 });
});

test('the ticket counter passes once moves 3 to 5 are written, and only the changed digits move', async ({ page }) => {
  const ticket = read('ticket/show.js');
  const starter = await check(page, 'ticket');
  expect(starter.failed).not.toContain('same');
  expect(starter.failed).toContain('onlyChanged');
  const done = ticket.replace('  // 3.\n  // 4.\n  // 5.\n', `  for (const a of el.getAnimations()) a.cancel();\n  const fold = el.animate(FOLD, { duration: 300 });\n  ${MOVE_5}\n`);
  expect(await check(page, 'ticket', done)).toEqual({ failed: [], all: 6 });
});

test('a rejection nobody handles fails a check that would pass, unless it is an AbortError', async ({ page }) => {
  const show = read('scoreboard/show.js');
  const thrown = show.replace('() => {}); // 5', "() => {}); // 5\n  Promise.reject(new TypeError('nobody caught this'));");
  expect((await check(page, 'scoreboard', thrown)).failed).toContain('oneAtATime');
  expect((await check(page, 'scoreboard', show.replace(', () => {});', ');'))).failed).toEqual([]);
});

test('no axe violations, and nothing wider than the page, before and after a part is opened', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'axe itself crashes the Firefox tab here');
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  await page.evaluate(axeSource);
  const found: string[] = [];
  const audit = async (state: string) => {
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    for (const theme of THEMES) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const { violations } = await page.evaluate(() =>
        (window as any).axe.run(document, { iframes: false, runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
      for (const v of violations) for (const n of v.nodes.slice(0, 3)) found.push(`[${state}, ${theme}] ${v.id}: ${n.target.join(' ')} ${n.any?.[0]?.message ?? ''}`);
    }
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (spill > 0) found.push(`[${state}] page scrolls sideways by ${spill}`);
  };
  await audit('closed');
  for (const tone of ['Mid', 'Staff']) {
    await page.getByRole('button', { name: tone, exact: true }).click();
    await audit(tone);
  }
  await check(page, 'ticket');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await audit('ran');
  expect(found, found.join('\n')).toEqual([]);
});

test('the reading level picks one set of notes', async ({ page }) => {
  const notes = page.locator('.ch-moves').filter({ hasText: 'What to notice' });
  await expect(page.locator('.ch-moves').filter({ hasText: 'What it does' })).toBeVisible();
  await expect(notes).toBeHidden();
  await page.getByRole('button', { name: 'Mid', exact: true }).click();
  await expect(notes).toBeVisible();
  await expect(page.locator('.ch-moves').filter({ hasText: 'What it does' })).toBeHidden();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every part and its code can be read', async ({ page }) => {
    await expect(page.locator('[data-practice-code]')).toHaveCount(4);
    await expect(page.locator('[data-practice-code]').first()).toContainText('fold.finished.then');
    await expect(page.getByRole('button', { name: 'Try it here' }).first()).toBeHidden();
  });
});

test('the departure board links here beside the hints of stages 2 and 3', async ({ page }) => {
  await page.goto('/challenges/departure-board/');
  const links = page.locator('[data-stage] .ch-practice-link a');
  await expect(links).toHaveCount(2);
  for (const stage of ['2', '3']) await expect(page.locator(`[data-stage="${stage}"] .ch-practice-link`)).toHaveCount(1);
});

test.describe('fix it yourself, inside a case', () => {
  const FIX = path.join(__dirname, '../../src/cases/fetch-race-abort/fix');
  const fix = (f: string) => fs.readFileSync(path.join(FIX, f), 'utf8');
  test.beforeEach(async ({ page }) => { await page.goto('/fetch-race-abort/'); });

  test('the starter shows a late reply, and the answer on the page passes every check', async ({ page }) => {
    expect(await check(page, 0)).toEqual({ failed: ['late-reply', 'emptied', 'cancelled'], all: 4 });
    expect(await check(page, 0, fix('answer.js'))).toEqual({ failed: [], all: 4 });
  });

  test('ignoring an old reply passes, except the check that it was cancelled', async ({ page }) => {
    const ignore = fix('search.js')
      .replace('export async function search(text, list) {', 'let latest = 0;\n\nexport async function search(text, list) {\n  const mine = ++latest;')
      .replace('  list.replaceChildren(...plants.map(item));', '  if (mine === latest) list.replaceChildren(...plants.map(item));');
    expect(await check(page, 0, ignore)).toEqual({ failed: ['cancelled'], all: 4 });
  });
});

for (const { slug, red, all } of [
  { slug: 'xss-innerhtml-trap', red: ['markup', 'no-elements'], all: 3 },
  { slug: 'debounce-vs-throttle-search', red: ['one-request', 'waits'], all: 4 },
]) {
  test(`fix it yourself in ${slug}: the starter fails, the answer on the page passes`, async ({ page }) => {
    await page.goto(`/${slug}/`);
    const answer = fs.readFileSync(path.join(__dirname, `../../src/cases/${slug}/fix/answer.js`), 'utf8');
    expect(await check(page, 0)).toEqual({ failed: red, all });
    expect(await check(page, 0, answer)).toEqual({ failed: [], all });
  });
}
