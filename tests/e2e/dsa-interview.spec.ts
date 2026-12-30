import { test, expect } from '@playwright/test';
import brackets from '../../src/dsa/lessons/stacks.mjs';
import names from '../../src/dsa/lessons/maps-and-sets.mjs';

test.use({ viewport: { width: 375, height: 740 } });

// The code editor takes the text box's place as it comes into view, so wait for it.
async function editorIn(scope: import('@playwright/test').Page | import('@playwright/test').Locator, label = '') {
  const box = scope.locator('.lesson-editor').filter({ hasText: label });
  await box.scrollIntoViewIfNeeded();
  const content = box.locator('.cm-content');
  await expect(content).toBeVisible();
  return content;
}

const sideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const solution = brackets.example.steps.map((s: { code: string }) => s.code).join('\n');

test('a problem keeps its pattern to itself until it is solved or given up', async ({ page }) => {
  await page.goto('/guides/dsa/interview/');
  await expect(page.locator('.lesson-static')).toBeHidden();
  await expect(page.getByText('The pattern:')).toHaveCount(0);

  await page.getByRole('button', { name: 'Problem 1', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Problem 1' })).toBeFocused();
  await expect(page.getByRole('timer')).toHaveText(/^Time \d+:\d\d$/);
  await (await editorIn(page, 'Your unbalanced function')).fill(solution);
  await page.getByRole('button', { name: 'Run the tests' }).click();
  await expect(page.getByText(`All ${brackets.write.tests.length} tests pass.`)).toBeVisible();
  await expect(page.getByText(/Solved in \d+:\d\d\. The pattern: A stack\./)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go through its lesson' })).toHaveAttribute('href', '../stacks/');
  await expect(page.getByRole('button', { name: /^Problem 1, solved in \d+:\d\d$/ })).toBeVisible();

  await page.getByRole('button', { name: 'Problem 2', exact: true }).click();
  await page.getByRole('button', { name: 'Show the pattern' }).click();
  await expect(page.getByText(/Stopped at \d+:\d\d\. The pattern: A heap of the k largest\./)).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);

  // Time spent on an unsolved problem survives a reload.
  await page.evaluate(() => {
    const all = JSON.parse(localStorage.getItem('casebook-dsa-v1') ?? '{}');
    all.interview.spent = { ...all.interview.spent, 'merge-intervals': 65 };
    localStorage.setItem('casebook-dsa-v1', JSON.stringify(all));
  });
  await page.reload();
  await page.getByRole('button', { name: 'Problem 3', exact: true }).click();
  await expect(page.getByRole('timer')).toHaveText(/^Time 1:0\d$/);

  // Solved once, the first problem starts from an empty function again.
  await page.getByRole('button', { name: /^Problem 1, solved in/ }).click();
  await expect(await editorIn(page, 'Your unbalanced function')).toHaveText('function unbalanced(text) {\n  \n}\n', { useInnerText: true });
});

test('on a due day the second problem counts as the review', async ({ page }) => {
  await page.goto('/guides/dsa/maps-and-sets/');
  await page.evaluate(() => localStorage.setItem('casebook-dsa-v1', JSON.stringify({ 'maps-and-sets': { review: { times: 1, due: '2026-01-01' } } })));
  await page.reload();
  const box = await editorIn(page, `Your ${names.again.fn} function`);
  await expect(box).toHaveText(names.again.starter, { useInnerText: true });
  await expect(page.getByText('Due today: this new problem counts as your review.')).toBeVisible();
  // The same words are also in the block for readers without JavaScript, which is hidden.
  await expect(page.getByText(names.again.prompt).filter({ visible: true })).toHaveCount(1);
  await box.fill(names.again.solution);
  const step = page.locator('.lesson-step[data-step="again"]');
  await step.getByRole('button', { name: 'Run the tests' }).click();
  await expect(step.getByText(`All ${names.again.tests.length} tests pass.`)).toBeVisible();
  await expect(step.getByText(/^Write it from blank again on \d+ \w+\.$/)).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});
