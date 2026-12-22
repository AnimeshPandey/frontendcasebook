import { test, expect } from '@playwright/test';
import { readFileSync } from 'fs';
import { resetCasebookStorage } from './helpers';
import tokens from '../../lib/tokens.js';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const CASE = '/this-four-rules/';
const SHOW = '.case-chapter { opacity: 1 !important; transform: none !important; } *, *::before, *::after { transition: none !important; animation: none !important; }';

test.beforeEach(async ({ page }) => {
  await resetCasebookStorage(page);
  await page.goto(CASE, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: SHOW });
});

test('predict: a first-try answer locks the options and shows why', async ({ page }) => {
  const box = page.locator('.case-check[data-check="predict"]');
  await expect(box.locator('.case-check__why')).toBeHidden();
  await expect(box.locator('[role="group"]')).toHaveAttribute('aria-labelledby', /case-check-/);
  await box.locator('[data-correct]').click();
  await expect(box.locator('.case-check__result')).toHaveText('Right.');
  await expect(box.locator('.case-check__why')).toBeVisible();
  await expect(box).toHaveAttribute('data-answered', 'right');
  for (const o of await box.locator('.case-check__opt').all()) await expect(o).toHaveAttribute('aria-disabled', 'true');
});

test('spot it: one miss shows the hint, a second-try answer is credited as late', async ({ page }) => {
  const box = page.locator('.case-check[data-check="spot"]');
  const hint = box.locator('.case-check__hint');
  await expect(hint).toBeHidden();
  await box.locator('.case-check__opt:not([data-correct])').first().click();
  await expect(box.locator('.case-check__result')).toHaveText(`Not that one. ${await hint.textContent()}`);
  await expect(hint).toBeHidden();
  await expect(box.locator('.case-check__why')).toBeHidden();
  await box.locator('[data-correct]').click();
  await expect(box.locator('.case-check__result')).toHaveText('Got it, on the second try.');
  await expect(box).toHaveAttribute('data-answered', 'wrong');
});

test('your turn: the score counts first tries and the case joins the review deck', async ({ page }) => {
  const turn = page.locator('[data-chapter="your-turn"] .case-check');
  await expect(turn).toHaveCount(3);
  await turn.nth(0).locator('.case-check__opt:not([data-correct])').first().click();
  await turn.nth(1).locator('[data-correct]').click();
  await expect(page.locator('.case-check__score')).toBeHidden();
  await turn.nth(2).locator('[data-correct]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.case-check__score')).toHaveText(/^2 of 3 on the first try\./);
  const done = await page.evaluate(() => (window as any).CaseyCompanion.getState().caseProgress['this-four-rules']?.completedAt);
  expect(done).toBeTruthy();
});

test('story mode: a check is its own beat, Casey asks, answering does not move the story on', async ({ page }) => {
  await page.locator('#case-story-btn').click();
  await expect(page.locator('dialog.story')).toHaveJSProperty('open', true);
  for (let k = 0; k < 20 && !(await page.locator('.story__stage .case-check').count()); k++) await page.keyboard.press('ArrowRight');
  const box = page.locator('.story__stage .case-check[data-check="predict"]');
  await expect(box).toBeVisible();
  await expect(page.locator('.story__bubble')).toHaveText(/Guess first/);
  await expect(page.locator('.story__casey')).toHaveAttribute('src', /think\.webp$/);
  const at = await page.locator('.story__count').textContent();
  await box.locator('[data-correct]').click();
  await expect(box.locator('.case-check__result')).toHaveText('Right.');
  await expect(page.locator('.story__count')).toHaveText(at!);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.story__next')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(box).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-chapter="hook"] .case-check[data-answered="right"]')).toHaveCount(1);
});

test('story mode fits 320 px with the extra chapter', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${CASE}?story=1`, { waitUntil: 'networkidle' });
  await expect(page.locator('dialog.story')).toHaveJSProperty('open', true);
  const wide = await page.evaluate(() => [...document.querySelectorAll('dialog.story *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.className));
  expect(wide).toEqual([]);
});

test('axe: answered checks and the pin card have no WCAG 2.2 AA violations in every theme', async ({ page }) => {
  for (const sel of ['predict', 'spot']) await page.locator(`.case-check[data-check="${sel}"] [data-correct]`).click();
  await page.locator('.case-check[data-check="recall"] .case-check__opt:not([data-correct])').first().click();
  await page.addScriptTag({ content: axeSource });
  const found: string[] = [];
  for (const theme of tokens.THEMES) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    const { violations } = await page.evaluate(() => (window as any).axe.run(
      { include: [...document.querySelectorAll('.case-check, .case-pin')].map((e) => [e]) },
      { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } },
    ));
    for (const v of violations) for (const n of v.nodes.slice(0, 3)) found.push(`[${theme}] ${v.id}: ${n.target.join(' ')}`);
  }
  expect(found, found.join('\n')).toEqual([]);
});

test('Check yourself on a case without a story: three levelled checks, a score, and no axe violations in any theme', async ({ page }) => {
  await page.goto('/alt-text-decorative/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: SHOW });
  const chapter = page.locator('[data-chapter="check"]');
  await expect(chapter.locator('h2')).toHaveText('Check yourself');
  const boxes = chapter.locator('.case-check');
  await expect(boxes).toHaveCount(3);
  for (const [i, level] of ['junior', 'mid', 'staff'].entries()) {
    await expect(boxes.nth(i)).toHaveAttribute('data-level', level);
    await boxes.nth(i).locator('[data-correct]').click();
    await expect(boxes.nth(i).locator('.case-check__why')).toBeVisible();
  }
  await expect(chapter.locator('.case-check__score')).toHaveText(/^3 of 3 on the first try/);
  await page.addScriptTag({ content: axeSource });
  const found: string[] = [];
  for (const theme of tokens.THEMES) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    const { violations } = await page.evaluate(() => (window as any).axe.run(document.querySelector('[data-chapter="check"]'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }));
    for (const v of violations) found.push(`[${theme}] ${v.id}: ${v.nodes[0].target.join(' ')}`);
  }
  expect(found, found.join('\n')).toEqual([]);
});
