import { test, expect } from '@playwright/test';
import drills from '../../src/_data/traces.js';

test('every drill has three choices, one of them good, and a length that gives nothing away', () => {
  for (const d of drills) {
    expect(d.choices, d.slug).toHaveLength(3);
    expect(d.choices.filter((c) => c.good), d.slug).toHaveLength(1);
  }
  const rank = (d: (typeof drills)[number]) => [...d.choices].sort((a, b) => a.label.length - b.label.length).findIndex((c) => c.good);
  for (const place of [0, 2]) expect(drills.filter((d) => rank(d) === place).length).toBeLessThanOrEqual(drills.length / 2);
});

test('every bar stays on the scale', () => {
  for (const d of drills) {
    for (const bar of [...d.before, ...d.after].flatMap((g) => g.rows).flatMap((r) => r.bars)) {
      expect(bar.left + bar.width, d.slug).toBeLessThanOrEqual(100);
    }
  }
});

test('the recordings still show what each drill says they show', () => {
  const rows = (slug: string, when: 'before' | 'after') => drills.find((d) => d.slug === slug)![when].flatMap((g) => g.rows);
  const row = (slug: string, when: 'before' | 'after', name: string) => rows(slug, when).find((r) => r.name === name)!;
  expect(row('the-bars-that-measured-each-other', 'before', 'Layout').value).toContain('600 times');
  expect(row('the-bars-that-measured-each-other', 'after', 'Layout').value).not.toContain('times');
  const longest = (value: string) => Number(value.match(/longest (\d+) ms/)?.[1] ?? 0);
  expect(longest(row('the-button-that-answered-late', 'after', 'Timer').value)).toBeLessThan(50);
  const left = (slug: string, when: 'before' | 'after', name: string) => row(slug, when, name).bars[0].left;
  expect(left('the-picture-nobody-asked-for', 'before', 'hero.png')).toBeGreaterThan(left('the-picture-nobody-asked-for', 'after', 'hero.png'));
  expect(left('the-page-that-stayed-blank', 'before', 'Largest Contentful Paint')).toBeGreaterThan(left('the-page-that-stayed-blank', 'after', 'Largest Contentful Paint'));
  expect(left('the-button-that-answered-late', 'before', 'First paint after the click')).toBeGreaterThan(left('the-button-that-answered-late', 'after', 'First paint after the click'));
  expect(left('the-account-page-in-single-file', 'before', 'messages')).toBeGreaterThan(left('the-account-page-in-single-file', 'after', 'messages'));
});

test('the repair and its recording appear only after a good call', async ({ page }) => {
  const [drill] = drills;
  await page.goto(`/traces/${drill.slug}/`);
  const after = page.getByRole('group', { name: 'Recording of the repaired page' });
  await expect(after).toBeHidden();
  await page.getByText(drill.choices.find((c) => !c.good)!.label).click();
  await expect(after).toBeHidden();
  await page.getByText(drill.choices.find((c) => c.good)!.label).click();
  await expect(after).toBeVisible();
});

test('a drill holds at 280 px', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 700 });
  for (const drill of drills) {
    await page.goto(`/traces/${drill.slug}/`);
    await page.getByText(drill.choices.find((c) => c.good)!.label).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), drill.slug).toBeLessThanOrEqual(0);
  }
});
