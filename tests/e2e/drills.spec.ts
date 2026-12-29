import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

// Every drill, in a real browser: the starter fails and the printed solution passes.
const ROOT = path.join(__dirname, '../../src/drills');
const slugs = fs.readdirSync(ROOT).filter((name) => fs.existsSync(path.join(ROOT, name, 'index.md')));

for (const slug of slugs) {
  test(`${slug}: the starter fails and the solution passes`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`/drills/${slug}/`);
    // The template engine can swallow the blank line Markdown needs, leaving a heading as literal text.
    await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible();
    await expect(page.locator('.article__body')).not.toContainText('## ');
    await page.getByRole('button', { name: 'Try it here' }).click();
    const block = page.locator('[data-practice]');
    await expect(block.locator('.cm-content')).toBeVisible();
    const run = async () => {
      await block.getByRole('button', { name: 'Run the checks' }).click();
      await expect(block.getByRole('status')).toContainText('checks passed', { timeout: 90_000 });
      return { rows: await block.locator('.ch-results li').count(), failed: await block.locator('.ch-results li.is-failed').allTextContents() };
    };
    expect((await run()).failed.length).toBeGreaterThan(0);

    await block.locator('.cm-content').click();
    // CodeMirror binds select-all to Cmd on any iPhone, whatever the host.
    const apple = await page.evaluate(() => /Mac/.test(navigator.platform) || /Mobile\/\w+/.test(navigator.userAgent));
    await page.keyboard.press(apple ? 'Meta+a' : 'Control+a');
    const files = path.join(ROOT, slug, 'files');
    const answer = fs.readdirSync(files).find((name) => name.startsWith('answer.'))!;
    await page.keyboard.insertText(fs.readFileSync(path.join(files, answer), 'utf8'));
    const solved = await run();
    expect(solved.failed).toEqual([]);
    await expect(block.locator('.ch-results li.is-passed')).toHaveCount(solved.rows);
    expect(await page.evaluate(() => localStorage.getItem('casebook-drills-v1'))).toContain(`"${slug}"`);
  });
}
