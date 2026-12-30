import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// The element is put on an ordinary guide page, the way any page could use it.
const PAGE = '/guides/backend/time-zones/';
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function place(page: Page, exercise: object, attributes: Record<string, string> = {}) {
  await page.goto(PAGE);
  await page.evaluate(async ({ exercise, attributes }) => {
    const url = '/assets/js/sandbox/element.js';
    await import(url);
    const box = document.createElement('casebook-sandbox') as HTMLElement & { exercise: object };
    for (const [name, value] of Object.entries(attributes)) box.setAttribute(name, value);
    box.append(Object.assign(document.createElement('pre'), { textContent: 'The starter, as text.' }));
    box.exercise = exercise;
    for (const type of ['pass', 'fail']) box.addEventListener(type, () => { box.dataset.said = `${box.dataset.said ?? ''}${type} `; });
    document.querySelector('article')!.prepend(box);
  }, { exercise, attributes });
  return page.locator('casebook-sandbox');
}

async function write(page: Page, code: string) {
  const content = page.locator('casebook-sandbox .cm-content').first();
  await content.waitFor();
  await content.fill(code);
}

const status = (page: Page) => page.locator('casebook-sandbox .lesson-status');

const double = { runtime: 'js', title: 'Your double function', starter: 'function double(n) {\n  return n;\n}', tests: [{ name: 'doubles two', call: 'double', args: [2], expected: 4 }] };

test('the js runtime grades, keeps the work and says pass or fail', async ({ page }) => {
  const box = await place(page, double, { save: 'x/double:write' });
  await expect(box.locator('pre', { hasText: 'as text' })).toHaveCount(0);
  await expect(box.locator('.lesson-editor')).toHaveCount(1);
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toHaveText('0 of 1 tests pass.');
  await expect(box.getByRole('listitem')).toContainText('Expected 4, got 2.');
  await write(page, 'const double = (n) => n * 2;');
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(status(page)).toHaveText('All 1 tests pass.');
  await expect(box).toHaveAttribute('data-said', 'fail pass ');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('casebook-dsa-v1')!)['x/double'].write)).toBe('const double = (n) => n * 2;');
  // The work comes back on the next visit, and Start again puts the starter back.
  const again = await place(page, double, { save: 'x/double:write' });
  await expect(again.locator('.cm-content')).toHaveText('const double = (n) => n * 2;');
  await again.getByRole('button', { name: 'Start again' }).click();
  await expect(again.locator('.cm-content')).toContainText('return n;');
});

test('a loop that never ends is stopped and the next run works', async ({ page }) => {
  const box = await place(page, double);
  await write(page, 'function double() { while (true) {} }');
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toContainText('Still running after 3000 ms');
  await write(page, 'const double = (n) => n * 2;');
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toHaveText('All 1 tests pass.');
});

test('the sql runtime grades a query and shows the rows', async ({ page }) => {
  const box = await place(page, {
    runtime: 'sql',
    title: 'Names in order',
    schema: "CREATE TABLE person (id integer PRIMARY KEY, name text); INSERT INTO person VALUES (1, 'Bo'), (2, 'Ana');",
    starter: 'SELECT name FROM person;\n',
    solution: 'SELECT name FROM person ORDER BY name;',
    extra: "INSERT INTO person VALUES (3, 'Aaron');",
  });
  await box.getByRole('button', { name: 'Run the query' }).click();
  await expect(status(page)).toContainText('Not yet.', { timeout: 20_000 });
  await expect(box.locator('caption').first()).toHaveText('Your result: 2 rows');
  await write(page, 'SELECT name FROM person ORDER BY name;');
  await box.getByRole('button', { name: 'Run the query' }).click();
  await expect(status(page)).toHaveText('Passed on both sets of rows.');
});

const counter = {
  runtime: 'dom',
  title: 'Your counter',
  edit: ['main.js'],
  files: {
    'main.js': "const out = document.querySelector('output');\ndocument.querySelector('button').addEventListener('click', () => { out.textContent = '1'; });",
    'index.html': '<button type="button">Add</button> <output>0</output>',
  },
  tests: [{ id: 'twice', name: 'two clicks count two' }],
  testSource: "export default [{ id: 'twice', stage: 1, name: 'two clicks count two', async run(t) { const add = t.get('button', 'Add'); await t.click(add); await t.click(add); t.equal(document.querySelector('output').textContent, '2', 'the count'); } }];",
};

test('the dom runtime shows the page and runs the tests in it', async ({ page }) => {
  const box = await place(page, counter);
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toHaveText('0 of 1 tests pass.', { timeout: 20_000 });
  await expect(box.getByRole('listitem')).toContainText('the count: expected 2, got 1');
  const preview = box.frameLocator('iframe[title="Preview of your page"]');
  await preview.getByRole('button', { name: 'Add' }).click();
  await expect(preview.locator('output')).toHaveText('1');
  await write(page, "const out = document.querySelector('output');\ndocument.querySelector('button').addEventListener('click', () => { out.textContent = String(Number(out.textContent) + 1); });");
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toHaveText('All 1 tests pass.', { timeout: 20_000 });
  expect(await box.locator('iframe').evaluateAll((frames) => frames.map((f) => f.getAttribute('sandbox')))).toEqual(['allow-scripts allow-forms']);
});

test('a file that cannot be read is reported with its line', async ({ page }) => {
  const box = await place(page, counter);
  await write(page, 'const a = 1;\nfunction (');
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toContainText('main.js, line 2:');
});

test('at 280 px nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 700 });
  const box = await place(page, counter);
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toHaveText('0 of 1 tests pass.', { timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

for (const theme of ['light', 'dark', 'high-contrast']) {
  test(`axe finds nothing in the element, ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    const box = await place(page, counter);
    await box.locator('.cm-content').waitFor();
    await box.getByRole('button', { name: 'Run the tests' }).click();
    await expect(status(page)).toHaveText('0 of 1 tests pass.', { timeout: 20_000 });
    // The preview is the reader's own page, so only the element around it is checked.
    await page.addScriptTag({ content: axeSource });
    const found = await page.evaluate(async () => {
      const { violations } = await (window as any).axe.run({ include: ['casebook-sandbox'], exclude: ['iframe'] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
      return violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`);
    });
    expect(found).toEqual([]);
  });
}

test('Tab leaves the editor for the run button', async ({ page }) => {
  const box = await place(page, double);
  await box.locator('.cm-content').click();
  await page.keyboard.press('Tab');
  await expect(box.getByRole('button', { name: 'Run the tests' })).toBeFocused();
});

test('a mouse gets no symbol keys', async ({ page }) => {
  const box = await place(page, double);
  await box.locator('.cm-content').waitFor();
  await expect(box.locator('.lesson-keys')).toBeHidden();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 700 } });

  test('a symbol key types at the cursor and keeps the editor open', async ({ page }) => {
    const box = await place(page, double);
    await write(page, 'const list = ');
    const keys = box.getByRole('group', { name: 'Symbols for Your double function' });
    for (const symbol of ['[', ']', ';']) await keys.getByRole('button', { name: symbol, exact: true }).tap();
    await expect(box.locator('.cm-content')).toHaveText('const list = [];');
    await expect(box.locator('.cm-content')).toBeFocused();
    const size = await keys.getByRole('button', { name: '(', exact: true }).boundingBox();
    expect(Math.min(size!.width, size!.height)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.addScriptTag({ content: axeSource });
    const found = await page.evaluate(async () => (await (window as any).axe.run({ include: ['casebook-sandbox'] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`));
    expect(found).toEqual([]);
  });
});

test('the preview shows what was logged, changes width and follows the typing', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const box = await place(page, counter);
  await write(page, "console.log('page is ready');");
  await box.getByRole('button', { name: 'Run the tests' }).click();
  const logged = box.getByRole('list', { name: 'Console' });
  await expect(logged).toContainText('page is ready');
  const frame = box.locator('iframe[title="Preview of your page"]');
  await box.getByRole('button', { name: '768' }).click();
  await expect(box.getByRole('button', { name: '768' })).toHaveAttribute('aria-pressed', 'true');
  expect((await frame.boundingBox())!.width).toBeGreaterThanOrEqual(768);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Typing alone refreshes the open preview, at the width that was chosen.
  await write(page, "console.warn('typed again'); document.querySelector('output').textContent = '7';");
  await expect(logged).toHaveText('warn: typed again');
  await expect(box.frameLocator('iframe[title="Preview of your page"]').locator('output')).toHaveText('7');
  expect((await frame.boundingBox())!.width).toBeGreaterThanOrEqual(768);
  await write(page, 'function (');
  await expect(logged).toContainText('main.js, line 1:');
  await page.addScriptTag({ content: axeSource });
  const found = await page.evaluate(async () => (await (window as any).axe.run({ include: ['casebook-sandbox'], exclude: ['iframe'] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`));
  expect(found).toEqual([]);
});

test('a TypeScript exercise runs with its types removed and keeps line numbers', async ({ page }) => {
  const loaded: string[] = [];
  page.on('request', (request) => loaded.push(new URL(request.url()).pathname));
  const starter = 'function total(prices: number[]): number {\n  return 0;\n}';
  const box = await place(page, { runtime: 'js', language: 'ts', title: 'Your total function', starter, tests: [{ name: 'adds them', call: 'total', args: [[2, 3]], expected: 5 }] });
  await expect(box.getByText('nothing checks them')).toBeVisible();
  await box.getByRole('button', { name: 'Run the tests' }).waitFor();
  expect(loaded).not.toContain('/assets/vendor/sucrase.js');
  await write(page, 'type Price = number;\nfunction total(prices: Price[]): Price {\n  return prices.reduce((sum: number, p) => sum + p, 0 as number);\n}');
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toHaveText('All 1 tests pass.');
  // An error thrown on line 5 is reported on line 5, although the lines above it held only types.
  await write(page, 'interface Item {\n  price: number;\n}\nfunction total(prices: number[]): number {\n  throw new Error(\'no prices\');\n}');
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(box.getByRole('listitem')).toContainText('no prices (line 5)');
  // A file that cannot be read says which line.
  await write(page, 'function total(prices: number[]) {\n  const sum: = 1;\n}');
  await box.getByRole('button', { name: 'Run the tests' }).click();
  await expect(status(page)).toHaveText('main.ts, line 2: Unexpected token');
});
