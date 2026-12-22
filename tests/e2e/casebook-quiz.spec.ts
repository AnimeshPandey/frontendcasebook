import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import tokens from '../../lib/tokens.js';

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { THEMES } = tokens;

test.use({ viewport: { width: 375, height: 812 } });

async function axeAllThemes(page: Page, where: string) {
  await page.addScriptTag({ content: axeSource });
  const found: string[] = [];
  for (const theme of THEMES) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    const { violations } = await page.evaluate(() =>
      (window as any).axe.run(document.querySelector('[data-quiz]'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    for (const v of violations) for (const n of v.nodes.slice(0, 3)) found.push(`[${where} ${theme}] ${v.id}: ${n.target.join(' ')}`);
  }
  await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
  expect(found, found.join('\n')).toEqual([]);
}

async function answerAll(page: Page) {
  for (;;) {
    await page.locator('.book-q__opt').first().click();
    const next = page.locator('[data-next]');
    const last = (await next.innerText()).includes('results');
    await next.click();
    if (last) break;
  }
}

test('quiz builder at 375: a learn quiz runs, explains each answer, scores, queues misses for review and passes axe in every theme', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/quiz/');
  await expect(page.locator('[data-pool]')).toContainText(/questions match/);
  await axeAllThemes(page, 'setup');

  await page.getByText('Case tracks').click();
  await page.locator('input[name=t][value=accessibility]').check();
  await page.locator('input[name=n][value="5"]').check();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.locator('[data-count]')).toHaveText('Question 1 of 5');
  expect(page.url()).toMatch(/t=accessibility&n=5&m=learn&s=[a-z0-9]+&q=([a-z0-9]+\.){4}[a-z0-9]+$/);

  await page.locator('.book-q__opt').first().click();
  await expect(page.locator('.book-q__why')).toContainText(/Right\.|Not quite\./);
  await expect(page.locator('.book-q__why a').first()).toBeVisible();
  await axeAllThemes(page, 'question');
  await page.locator('[data-next]').click();
  await expect(page.locator('[data-count]')).toBeFocused();
  await answerAll(page);

  await expect(page.locator('[data-score]')).toHaveText(/^\d of 5 right$/);
  await expect(page.locator('[data-score]')).toBeFocused();
  const missed = await page.locator('.quiz-missed > li').count();
  const queue = await page.evaluate(() => JSON.parse(localStorage.getItem('casebook-companion-v1') || '{}').reviewQueue || []);
  expect(queue.length > 0).toBe(missed > 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await axeAllThemes(page, 'results');
});

test('a shared quiz link gives another reader the same questions in the same order', async ({ page, browser }) => {
  await page.goto('/quiz/');
  await page.locator('input[name=m][value=test]').check();
  await page.locator('input[name=n][value="5"]').check();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  const url = page.url();
  const prompts: string[] = [];
  for (let i = 0; i < 5; i++) {
    prompts.push(await page.locator('.book-q__prompt').innerText());
    await expect(page.locator('[data-next]')).toBeDisabled();
    await page.locator('.book-q__opt').nth(1).click();
    await expect(page.locator('.book-q__opt').nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.book-q__why')).toBeEmpty();
    await page.locator('[data-next]').click();
  }
  await expect(page.locator('[data-score]')).toHaveText(/of 5 right/);

  const other = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
  await other.goto(url);
  await expect(other.locator('[data-shared]')).toContainText('5 questions');
  await other.getByRole('button', { name: 'Start this quiz' }).click();
  for (let i = 0; i < 5; i++) {
    await expect(other.locator('.book-q__prompt')).toHaveText(prompts[i]);
    await other.locator('.book-q__opt').first().click();
    await other.locator('[data-next]').click();
  }
  await other.close();
});

test('timed mode shows the time left, and a reload resumes the run', async ({ page }) => {
  await page.goto('/quiz/');
  await page.locator('input[name=m][value=timed]').check();
  await page.locator('input[name=n][value="5"]').check();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.locator('[data-timer]')).toHaveText(/^Time left [45]:\d\d$/);
  await page.locator('.book-q__opt').first().click();
  await page.locator('[data-next]').click();
  await page.reload();
  await page.getByRole('button', { name: /Continue your last quiz \(question 2\)/ }).click();
  await expect(page.locator('[data-count]')).toHaveText('Question 2 of 5');
  await page.getByRole('button', { name: 'End the quiz' }).click();
  await expect(page.locator('[data-score]')).toHaveText(/of 1 right/);
});
