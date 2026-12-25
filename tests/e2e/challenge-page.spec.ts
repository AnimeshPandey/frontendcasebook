import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import tokens from '../../lib/tokens.js';

const PAGE = '/challenges/departure-board/';
const KEY = 'casebook-challenges-v1';
const DIR = path.join(__dirname, '../../src/challenges/departure-board');
const read = (f: string) => fs.readFileSync(path.join(DIR, f), 'utf8');
const { stages } = JSON.parse(read('challenge.json'));
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { THEMES } = tokens;

const $ = (page: Page, name: string) => page.locator(`[data-${name}]`);
const seed = (page: Page, saved: object) =>
  page.addInitScript(([key, value]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(key, value);
  }, [KEY, JSON.stringify({ 'departure-board': saved })]);
const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}')['departure-board'], KEY);

async function start(page: Page, mode: 'type' | 'blocks', files?: Record<string, string>) {
  if (files) await seed(page, { mode, files, opened: 5, view: 5 });
  await page.goto(PAGE);
  await $(page, 'begin').click();
  await expect($(page, 'run')).toBeVisible();
  await page.locator(`[data-mode="${mode}"]`).click();
  await expect(page.locator(`[data-mode="${mode}"]`)).toHaveAttribute('aria-pressed', 'true');
  if (mode === 'type') await expect(page.locator('.cm-content')).toBeVisible();
}
async function run(page: Page, says: string | RegExp) {
  await $(page, 'run').click();
  await expect($(page, 'summary')).toContainText(says, { timeout: 30_000 });
  await expect($(page, 'run')).toHaveText('Run');
}

test.beforeEach(() => { test.setTimeout(90_000); });

test('nothing runs until Run is pressed, and code survives a reload', async ({ page }) => {
  await start(page, 'type', { 'main.js': `${read('solutions/junior/main.js')}\n// mine` });
  await expect($(page, 'preview').locator('iframe')).toHaveCount(0);
  await run(page, '14 of 14 passed');
  await expect($(page, 'results').locator('.is-failed')).toHaveCount(0);
  await page.reload();
  await expect($(page, 'begin')).toHaveText('Carry on from stage 5');
  await $(page, 'begin').click();
  await expect(page.locator('.cm-content')).toContainText("import { first, onUpdate } from './station.js';");
  await expect($(page, 'preview').locator('iframe')).toHaveCount(0);
  expect((await saved(page)).files['main.js']).toContain('// mine');
});

test('a page that closed in the middle of a run says so, and runs nothing', async ({ page }) => {
  await seed(page, { mode: 'type', files: { 'main.js': 'const mine = 1;' }, running: true });
  await page.goto(PAGE);
  await expect($(page, 'start-notice')).toContainText('Your code is safe');
  await $(page, 'begin').click();
  await expect(page.locator('.cm-content')).toContainText('const mine = 1;');
  await expect($(page, 'preview').locator('iframe')).toHaveCount(0);
});

test('damaged or blocked storage does not stop anyone', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, '{"departure-board":{"files":{"main.js":7,"station.js":"x"},"opened":99,"view":-4,"mode":"x","order":[],"interview":"no"}}');
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function setItem(k, v) { if (k === key) throw new Error('full'); set.call(this, k, v); };
  }, KEY);
  await page.goto(PAGE);
  await $(page, 'begin').click();
  await expect($(page, 'save-notice')).toContainText('not letting the page save');
  await page.locator('[data-mode="type"]').click();
  await expect(page.locator('.cm-content')).toContainText('body.innerHTML');
  await run(page, '0 of 2 passed');
});

test('too much code is kept in the editor but not run or saved', async ({ page }) => {
  await start(page, 'type', { 'main.js': 'const small = 1;' });
  await page.locator('.cm-content').click();
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', `// big\n${'const letters = "abcdefghijklmnopqrstuvwxyz";\n'.repeat(22_000)}`);
    const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', { value: data });
    document.querySelector('.cm-content')!.dispatchEvent(paste);
  });
  await expect($(page, 'save-notice')).toContainText('over the 100 KB', { timeout: 20_000 });
  await run(page, 'Nothing was run.');
  await expect($(page, 'problem')).toContainText('over 100 KB');
  expect((await saved(page)).files['main.js']).toBe('const small = 1;');
});

test('a mistake is shown at its line, and the last good code still runs after the fix', async ({ page }) => {
  await start(page, 'type', { 'main.js': `${'// a line\n'.repeat(60)}const broken = ;\n` });
  await run(page, 'Nothing was run.');
  await expect($(page, 'problem')).toContainText('main.js, line 61');
  await expect($(page, 'problem')).toContainText('const broken = ;');
  await page.getByRole('button', { name: 'Go to line 61' }).click();
  await expect(page.locator('.ch-editor__note')).toContainText('Unexpected token');
  await expect(page.locator('.cm-content')).toBeFocused();
});

test('an endless loop is stopped and the page stays usable', async ({ page }) => {
  await start(page, 'type', { 'main.js': "import { first } from './station.js';\nwhile (first) {}\n" });
  await run(page, 'Stopped.');
  await expect($(page, 'problem')).toContainText('main.js, line 2');
  await expect($(page, 'preview').locator('iframe')).toHaveCount(0);
  expect((await saved(page)).running).toBe(false);
});

test('blocks can be arranged from the keyboard and pass the stage', async ({ page }) => {
  await start(page, 'blocks');
  await expect(page.locator('.case-check').first()).toBeVisible();
  await run(page, '2 of 2 passed');
  await $(page, 'next-stage').click();
  await expect(page.locator('#ch-stage-2')).toBeFocused();

  const block = (text: string) => $(page, 'blocks').locator('.ch-pool__block', { hasText: text });
  const right: string[] = stages[1].phone.blocks;
  for (const line of [right[1], right[0], ...right.slice(2)]) {
    await block(line).focus();
    await page.keyboard.press('Enter');
  }
  const placed = $(page, 'blocks').locator('.ch-block');
  await expect(placed).toHaveCount(5);
  await expect(placed.first()).toContainText(right[1]);
  await page.getByRole('button', { name: 'Move line 1 up' }).focus();
  await page.keyboard.press('Enter');
  await expect(placed.first()).toContainText(right[1]);
  await page.getByRole('button', { name: 'Move line 1 down' }).focus();
  await page.keyboard.press('Space');
  await expect(placed.first()).toContainText(right[0]);
  await expect(page.getByRole('button', { name: 'Move line 2 down' })).toBeFocused();
  await run(page, '6 of 6 passed');

  await page.reload();
  await $(page, 'begin').click();
  await expect(placed).toHaveCount(5);
  await page.locator('[data-mode="type"]').click();
  await expect(page.locator('.cm-content')).toContainText(right[4]);
});

test('with a slow editor, Run still runs the starter, not the solved blocks', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones start with blocks');
  await page.route('**/vendor/codemirror.js', async (route) => {
    await new Promise((done) => setTimeout(done, 3_000));
    await route.continue();
  });
  await page.goto(PAGE);
  await $(page, 'begin').click();
  await run(page, '0 of 2 passed');
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect($(page, 'summary')).toContainText('0 of 2 passed');
});

test('the keyboard help never sits under the results', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  await $(page, 'begin').click();
  await run(page, '0 of 2 passed');
  const help = (await page.locator('.ch-keys').boundingBox())!;
  const side = (await page.locator('.ch-bench__side').boundingBox())!;
  expect(help.x + help.width).toBeLessThanOrEqual(side.x);
});

test('a wrong block is caught, or pointed out', async ({ page }) => {
  await seed(page, { mode: 'blocks', opened: 2, view: 2, order: { 2: [0, 1, 2, 3, 4, 5] } });
  await page.goto(PAGE);
  await $(page, 'begin').click();
  await run(page, '5 of 6 passed');
  await expect($(page, 'results').locator('.is-failed')).toContainText('does not show before its flap turns');
  await page.getByRole('button', { name: 'Take line 6 out' }).click();
  await $(page, 'blocks').locator('.ch-pool__block', { hasText: 'setTimeout' }).click();
  await run(page, '6 of 6 passed. But one block you used is wrong.');
});

test('every stage can be finished with blocks and questions', async ({ page }) => {
  await seed(page, { mode: 'blocks', opened: 5, view: 1, order: { 2: [0, 1, 2, 3, 4] } });
  await page.goto(PAGE);
  await $(page, 'begin').click();
  for (const [i, total] of [2, 6, 8, 11, 14].entries()) {
    await page.getByRole('button', { name: `Stage ${i + 1}`, exact: true }).click();
    await run(page, `${total} of ${total} passed`);
    if (i !== 1) {
      const stage = page.locator(`[data-stage="${i + 1}"]`);
      await stage.locator('[data-correct]').click();
      await expect(stage.locator('.case-check__why')).toBeVisible();
    }
  }
  await $(page, 'next-stage').click();
  await expect(page.locator('#ch-review-title')).toBeFocused();
});

test('blocks can be dragged', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the mouse drives the same pointer events');
  await seed(page, { mode: 'blocks', opened: 2, view: 2, order: { 2: [0, 1, 2] } });
  await page.goto(PAGE);
  await $(page, 'begin').click();
  const grip = $(page, 'blocks').locator('.ch-grip').first();
  await grip.scrollIntoViewIfNeeded();
  const from = (await grip.boundingBox())!;
  const to = (await $(page, 'blocks').locator('.ch-block').nth(2).boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, to.y + to.height - 4, { steps: 12 });
  await page.mouse.up();
  expect((await saved(page)).order[2]).toEqual([1, 2, 0]);
});

test('a failed test can be watched, step by step, from the keyboard', async ({ page }) => {
  await start(page, 'type', { 'main.js': read('solutions/junior/main.js').replace('.row), 2000)', '.row), 0)') });
  await run(page, 'of 14 passed');
  const failed = $(page, 'results').locator('.is-failed').first();
  await expect(failed).toContainText('Expected');
  await failed.getByRole('button', { name: /^Watch/ }).focus();
  await page.keyboard.press('Enter');
  await expect($(page, 'watch-step')).toContainText('This is where it goes wrong', { timeout: 30_000 });
  await expect($(page, 'watch-diff')).toContainText('Got');
  await expect(page.frameLocator('[data-preview] iframe').locator('[data-casebook-paw]')).toHaveCount(1);
  await $(page, 'watch-back').focus();
  await page.keyboard.press('Enter');
  await expect($(page, 'watch-step')).not.toContainText('goes wrong');
  await expect($(page, 'watch-diff')).toBeHidden();
  await $(page, 'watch-next').focus();
  await page.keyboard.press('Enter');
  await expect($(page, 'watch-step')).toContainText('This is where it goes wrong');
  await $(page, 'watch-stop').click();
  await expect($(page, 'preview-title')).toHaveText('Your board');
});

test('with reduced motion, Watch shows still steps and the preview starts calm', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 'type');
  await expect($(page, 'calm')).toBeChecked();
  await run(page, '0 of 2 passed');
  await $(page, 'results').getByRole('button', { name: /^Watch/ }).first().click();
  await expect($(page, 'watch-step')).toContainText(/^Step 1 of \d+/);
  await page.waitForTimeout(800);
  await expect($(page, 'watch-step')).toContainText(/^Step 1 of \d+/);
});

test('the finished board can be laid over the preview', async ({ page }) => {
  await start(page, 'type', { 'main.js': read('solutions/mid/main.js') });
  await run(page, '14 of 14');
  await $(page, 'compare').check();
  await expect($(page, 'preview').locator('iframe')).toHaveCount(2);
  await $(page, 'slide').fill('20');
  await expect($(page, 'preview').locator('iframe').nth(1)).toHaveCSS('clip-path', 'inset(0px 0px 0px 20%)');
  await $(page, 'difference').check();
  await expect($(page, 'preview').locator('iframe').nth(1)).toHaveCSS('mix-blend-mode', 'difference');
  await $(page, 'compare').uncheck();
  await expect($(page, 'preview').locator('iframe')).toHaveCount(1);
});

test('the keyboard can run the code, leave the editor and move between panels', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no Tab key');
  await start(page, 'type');
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Tab');
  await expect(editor).not.toBeFocused();
  await editor.click();
  await page.keyboard.press('Control+Enter');
  await expect($(page, 'summary')).toContainText('0 of 2 passed', { timeout: 30_000 });
  await editor.click();
  for (const panel of ['preview', 'results', 'code']) {
    await page.keyboard.press('F6');
    await expect(page.locator(`[data-panel="${panel}"]`)).toBeFocused();
  }
  await page.keyboard.press('Shift+F6');
  await expect(page.locator('[data-panel="results"]')).toBeFocused();
});

test('the ring round a panel is for the keyboard, not for a click inside it', async ({ page }) => {
  await start(page, 'type');
  await run(page, '0 of 2 passed');
  const code = page.locator('[data-panel="code"]');
  await expect(code).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('F6');
  await expect(page.locator('.ch-panel:focus')).toHaveCSS('outline-style', 'solid');
});

test('the interview keeps time, hides hints and holds the answers', async ({ page }) => {
  await seed(page, { mode: 'type', interview: { used: 35 * 60_000 - 1500, since: null, done: false } });
  await page.goto(PAGE);
  await expect($(page, 'begin-interview')).toBeHidden();
  await $(page, 'begin').click();
  await expect($(page, 'time')).toHaveText(/^10:0\d$/);
  await expect($(page, 'stage-nav').getByRole('button')).toHaveCount(4);
  await expect($(page, 'clock-news')).toHaveText('10 minutes left.', { timeout: 5000 });
  await expect(page.locator('[data-hints]').first()).toBeHidden();
  await $(page, 'pause').click();
  const at = await $(page, 'time').textContent();
  await page.waitForTimeout(1300);
  await expect($(page, 'time')).toHaveText(at!);
  await page.reload();
  await expect($(page, 'begin')).toHaveText('Carry on with the interview');
  await $(page, 'begin').click();
  await $(page, 'end').click();
  await expect($(page, 'timer')).toBeHidden();
  await expect($(page, 'answers-list')).toBeHidden();
  await expect(page.locator('[data-stage].is-current [data-hints]')).toBeVisible();
  await $(page, 'show-answers').click();
  await expect($(page, 'answers-list')).toBeVisible();
});

test('the bench holds still while the editor loads', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones start with blocks');
  await page.route('**/vendor/codemirror.js', async (route) => {
    await new Promise((done) => setTimeout(done, 1_000));
    await route.continue();
  });
  await page.goto(PAGE);
  await $(page, 'begin-interview').click();
  const blocks = page.locator('[data-mode="blocks"]');
  await expect(blocks).toBeVisible();
  const where = async () => [(await blocks.boundingBox())!.y, (await $(page, 'run').boundingBox())!.y];
  const before = await where();
  await expect(page.locator('.cm-content')).toBeVisible();
  expect(await where()).toEqual(before);
});

test('in an interview, passing a stage brings the next one', async ({ page }) => {
  await page.goto(PAGE);
  await $(page, 'begin-interview').click();
  await page.locator('[data-mode="blocks"]').click();
  await expect(page.getByRole('button', { name: 'Open stage 2' })).toHaveCount(0);
  await run(page, 'Stage 2 has arrived');
  await expect($(page, 'stage-nav').getByRole('button')).toHaveCount(2);
});

test('the review prompt carries the code, the failures and the checklist', async ({ page }) => {
  await start(page, 'type', { 'main.js': 'const mine = "``` odd";' });
  await run(page, 'of 14 passed');
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('no')) } }); });
  await page.locator('[data-copy]').click();
  const text = await $(page, 'prompt').locator('textarea').inputValue();
  for (const part of ['const mine', 'Every train has a row of 31 flaps', 'Ask me questions', 'The table is still a table.', 'The manager rings']) expect(text).toContain(part);
});

test('your runs replay one at a time, and one button deletes them', async ({ page }) => {
  await page.goto(PAGE);
  const tests: { id: string; name: string; stage: number }[] = await page.evaluate(() => JSON.parse(document.getElementById('challenge-data')!.textContent!).tests);
  const one = tests.filter((t) => t.stage === 1).map((t) => t.id);
  const upToTwo = tests.filter((t) => t.stage <= 2);
  const minute = 60_000;
  const runs = [
    { at: 0, stage: 1, passed: [], files: { 'main.js': 'let a = 1;' } },
    { at: 4 * minute, stage: 1, passed: one.slice(1), files: { 'main.js': 'let a = 1;\nlet b = 2;' } },
    { at: 10 * minute, stage: 2, passed: one, files: { 'main.js': 'let a = 3;\nlet b = 2;' } },
  ];
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify({ 'departure-board': { runs, opened: 2, view: 2, files: { 'main.js': 'const mine = 1;' } } })]);
  await page.reload();
  const changes = $(page, 'replay-changes');
  await $(page, 'replay').locator('summary').click();
  await expect($(page, 'replay-summary')).toHaveText(`3 runs over 10 minutes. Stage 2 took 6 of them. \u201c${tests.find((t) => t.id === one[0])!.name}\u201d failed 2 times.`);
  await expect($(page, 'replay-run')).toHaveText(`Run 3 of 3, stage 2, 10 minutes in: ${one.length} of ${upToTwo.length} tests passed.`);
  await expect(changes.locator('li')).toHaveText(upToTwo.filter((t) => t.stage === 2).map((t) => t.name));
  await expect(changes.locator('del')).toHaveText('\u2212 let a = 1;');
  await expect(changes.locator('ins')).toHaveText('+ let a = 3;');
  await $(page, 'replay-pick').focus();
  await page.keyboard.press('Home');
  await expect($(page, 'replay-run')).toContainText('Run 1 of 3, stage 1, 0 minutes in: 0 of');
  await expect(changes).toContainText('Changes from the starter code:');
  await expect(changes.locator('ins')).toHaveText('+ let a = 1;');
  await page.keyboard.press('ArrowRight');
  await expect(changes).toContainText('Changes since run 1:');
  await expect(changes.locator('ins')).toHaveText('+ let b = 2;');
  await expect(changes.locator('del')).toHaveCount(0);
  page.once('dialog', (d) => d.dismiss());
  await $(page, 'replay-delete').click();
  expect((await saved(page)).runs).toHaveLength(3);
  page.once('dialog', (d) => d.accept());
  await $(page, 'replay-delete').click();
  await expect($(page, 'replay')).toBeHidden();
  expect(await saved(page)).toMatchObject({ runs: [], files: { 'main.js': 'const mine = 1;' } });

  await start(page, 'type');
  await run(page, /of \d+ passed/);
  await expect($(page, 'replay')).toBeVisible();
  await $(page, 'replay').locator('summary').click();
  await expect($(page, 'replay-summary')).toHaveText(/^1 run\./);
});

test('starting again asks first, then clears everything', async ({ page }) => {
  await start(page, 'type', { 'main.js': 'const mine = 1;' });
  page.once('dialog', (d) => d.dismiss());
  await $(page, 'reset').click();
  expect((await saved(page)).files['main.js']).toBe('const mine = 1;');
  page.once('dialog', (d) => d.accept());
  await $(page, 'reset').click();
  await expect($(page, 'begin')).toHaveText('Start coding');
  expect((await saved(page)).files).toEqual({});
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the brief, stages, hints, checks and answers can all be read', async ({ page }) => {
    await page.goto(PAGE);
    for (const stage of stages) await expect(page.getByRole('heading', { name: stage.title })).toBeVisible();
    await expect(page.getByText('Every train has a row of 31 flaps')).toBeVisible();
    await expect(page.locator('.ch-demo noscript p')).toBeVisible();
    await expect($(page, 'run')).toBeHidden();
    await expect($(page, 'begin')).toBeHidden();
    await page.locator('[data-answers] summary').first().click();
    await expect(page.locator('[data-answers] pre').first()).toBeVisible();
  });
});

test('no axe violations in any state or theme', async ({ page, isMobile, browserName }) => {
  test.skip(browserName === 'firefox', 'axe itself crashes the Firefox tab here');
  test.setTimeout(240_000);
  await start(page, 'type', { 'main.js': "import { first } from './station.js';\nconsole.log('hello');\nnope();\n" });
  await page.reload();
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; } .ch-runbar { position: static !important; }' });
  await page.evaluate(axeSource);
  const found: string[] = [];
  const check = async (state: string) => {
    await page.waitForTimeout(600);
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
  await check('before');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await check('everything open');
  await $(page, 'begin').click();
  await expect(page.locator('.cm-content')).toBeVisible();
  await check('editor');
  await run(page, 'of 14 passed');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await check('failed');
  await $(page, 'compare').check();
  await check('compare');
  await $(page, 'results').getByRole('button', { name: /^Watch/ }).first().click();
  await expect($(page, 'watch-diff')).toBeVisible({ timeout: 30_000 });
  await check('watch');
  await page.locator('[data-mode="blocks"]').click();
  await page.getByRole('button', { name: 'Stage 2', exact: true }).click();
  await $(page, 'blocks').locator('.ch-pool__block').first().click();
  await $(page, 'blocks').locator('.ch-pool__block').first().click();
  await check('blocks');
  if (!isMobile) {
    await page.setViewportSize({ width: 320, height: 640 });
    await check('blocks at 320');
  }
  expect(found, found.join('\n')).toEqual([]);
});
