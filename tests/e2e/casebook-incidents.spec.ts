import { test, expect } from '@playwright/test';
import incidents from '../../src/_data/incidents.json' assert { type: 'json' };

test('every step has one good call and three choices', () => {
  for (const drill of incidents) {
    for (const step of drill.steps) {
      expect(step.choices.filter((c) => c.good), `${drill.slug} ${step.question}`).toHaveLength(1);
      expect(step.choices).toHaveLength(3);
    }
  }
});

test('the next step appears only after a good call', async ({ page }) => {
  const [drill] = incidents;
  await page.goto(`/incidents/${drill.slug}/`);
  const steps = page.locator('[data-incident] > li');
  await expect(steps.nth(1)).toBeHidden();
  const [first] = drill.steps;
  await page.getByText(first.choices.find((c) => !c.good)!.label).click();
  await expect(steps.nth(1)).toBeHidden();
  await page.getByText(first.choices.find((c) => c.good)!.label).click();
  await expect(steps.nth(1)).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every step is on the page', async ({ page }) => {
    const [drill] = incidents;
    await page.goto(`/incidents/${drill.slug}/`);
    await expect(page.locator('[data-incident] > li').last()).toBeVisible();
  });
});

test('the length of a choice does not give the answer away', () => {
  const steps = incidents.flatMap((d) => d.steps);
  const rank = (s: (typeof steps)[number]) => [...s.choices].sort((a, b) => a.label.length - b.label.length).findIndex((c) => c.good);
  for (const place of [0, 2]) {
    expect(steps.filter((s) => rank(s) === place).length).toBeLessThanOrEqual(steps.length / 2);
  }
});
