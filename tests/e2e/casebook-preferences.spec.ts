import { test, expect } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

const CASE = '/key-prop-identity/';

test.describe('Casey preferences', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('turning the voice off hides the Listen buttons, turning it on brings them back', async ({ page }) => {
    await page.goto(CASE);
    const listen = page.locator('.casey-coach__voice').first();
    await expect(listen).toBeVisible();

    await page.locator('#casebook-prefs-btn').click();
    const voice = page.locator('#casebook-prefs-menu [data-casebook-pref="voice"]');
    await voice.click();
    await expect(voice).toHaveAttribute('aria-checked', 'false');
    await expect(listen).toBeHidden();
    await expect(page.locator('#casebook-prefs-menu [data-casebook-pref="speed"]').first()).toBeDisabled();
    await expect(page.locator('#casebook-prefs-menu [data-casebook-pref="autoNext"]')).toBeDisabled();

    await voice.click();
    await expect(listen).toBeVisible();
  });

  test('voice speed applies to playback, and the caption shows the line being read', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('casebook-prefs-v1', JSON.stringify({ speed: 1.3 }));
      document.addEventListener('casey-voice-start', (e: any) => {
        (window as any).__rate = e.detail && e.detail.audio ? e.detail.audio.playbackRate : null;
      });
    });
    await page.goto(CASE);
    await page.locator('.casey-coach__voice').first().click();
    await expect.poll(() => page.evaluate(() => (window as any).__rate)).toBe(1.3);
    const caption = page.locator('.casey-coach__caption').first();
    await expect(caption).toBeVisible();
    await expect(caption).not.toBeEmpty();
    await expect(page.locator('.case-chapter--voiced')).toHaveCount(1);

    await page.locator('.casey-coach__voice-all').first().click();
    await expect(caption).toBeHidden();
    await expect(page.locator('.case-chapter--voiced')).toHaveCount(0);
  });

  test('Reduce motion sets the reduced-motion class without a system setting', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    const html = page.locator('html');
    await expect(html).not.toHaveClass(/casebook--reduce-motion/);
    await page.locator('#casebook-prefs-btn').click();
    const motion = page.locator('#casebook-prefs-menu [data-casebook-pref="motion"]');
    await motion.click();
    await expect(motion).toHaveAttribute('aria-checked', 'true');
    await expect(html).toHaveClass(/casebook--reduce-motion/);
    await page.reload();
    await expect(html).toHaveClass(/casebook--reduce-motion/);
  });

  test('the panel says when progress was last saved to a file', async ({ page }) => {
    await page.goto(CASE);
    await page.locator('#casebook-prefs-btn').click();
    await page.locator('#casebook-prefs-menu summary').click();
    const line = page.locator('#casebook-prefs-menu [data-casebook-last-save]');
    await expect(line).toHaveText('Not saved to a file from this browser yet.');
    await Promise.all([page.waitForEvent('download'), page.locator('#casebook-prefs-menu [data-casebook-export]').click()]);
    await expect(line).toHaveText(/^Last saved to a file on \d{1,2} [A-Z][a-z]+ 20\d\d\.$/);
  });

  test('asking the browser to keep progress reports what it answered', async ({ page }) => {
    await page.addInitScript(() => {
      let asked = 0;
      Object.defineProperty(navigator.storage, 'persisted', { value: async () => false });
      Object.defineProperty(navigator.storage, 'persist', { value: async () => ++asked > 1 });
    });
    await page.goto(CASE);
    await page.locator('#casebook-prefs-btn').click();
    await page.locator('#casebook-prefs-menu summary').click();
    const ask = page.locator('#casebook-prefs-menu [data-casebook-keep]');
    const reply = page.locator('#casebook-prefs-menu [data-casebook-keep-status]');
    await ask.click();
    await expect(reply).toHaveText('The browser said no. Save a file to be safe.');
    await ask.click();
    await expect(reply).toHaveText('This browser has agreed not to clear it when space runs low.');
    await expect(ask).toBeHidden();
  });

  test('a saved progress file round-trips, and Pro or sign-in keys in a file are ignored', async ({ page }) => {
    const more = {
      'casebook-book-v1': '{"cards":{"01-debounce-throttle#1":{"step":2}}}',
      'casebook-book-plan-weeks': '{"Week 1":1}',
      'casebook-quiz-v1': '{"best":{"react":8}}',
      'casebook-questions-v1': '{"cards":{"frontend/keys-and-identity":{"streak":1,"due":"2027-01-09"}}}',
      'casebook-predict-v1': '{"seen":["batching"]}',
      'casebook-challenges-v1': '{"plant-finder":{"passed":true}}',
      'casebook-plan-v1': '{"v":1,"start":"2027-01-04","tracks":["react"],"level":"mid","done":[]}',
      'casebook-spot-v1': '{"stale-closure-interval":[4,7]}',
      'casebook-adr-draft-v1': '{"num":"7","title":"Store drafts in IndexedDB","status":"accepted"}',
      'casebook-dsa-v1': '{"stacks":{"write":"function unbalanced() {}","review":{"times":1,"due":"2027-01-02"}}}',
    };
    await page.addInitScript((seed) => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('casebook-companion-v1', JSON.stringify({ casesCompleted: ['key-prop-identity'] }));
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    }, more);
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await page.locator('#casebook-prefs-btn').click();
    await page.locator('#casebook-prefs-menu .casey-panel__more summary').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#casebook-prefs-menu [data-casebook-export]').click(),
    ]);
    const saved = JSON.parse(require('fs').readFileSync(await download.path(), 'utf8'));
    expect(saved.app).toBe('frontendcasebook');
    expect(JSON.parse(saved.data['casebook-companion-v1']).casesCompleted).toContain('key-prop-identity');
    for (const [k, v] of Object.entries(more)) expect(saved.data[k], k).toBe(v);

    saved.data.casebookPro = '{"active":true}';
    saved.data['casebook-auth-v1'] = '{"email":"x"}';
    await page.evaluate((keys) => ['casebook-companion-v1', ...keys].forEach((k) => localStorage.removeItem(k)), Object.keys(more));
    page.once('dialog', (d) => d.accept());
    await Promise.all([
      page.waitForEvent('load'),
      page.locator('#casebook-prefs-menu [data-casebook-import-input]').setInputFiles({
        name: 'progress.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)),
      }),
    ]);
    const after = await page.evaluate((m) => ({
      companion: localStorage.getItem('casebook-companion-v1'),
      pro: localStorage.getItem('casebookPro'),
      auth: localStorage.getItem('casebook-auth-v1'),
      more: Object.fromEntries(Object.keys(m).map((k) => [k, localStorage.getItem(k)])),
    }), more);
    expect(JSON.parse(after.companion!).casesCompleted).toContain('key-prop-identity');
    expect(after.pro).toBeNull();
    expect(after.auth).toBeNull();
    expect(after.more).toEqual(more);
  });

  test('a file with a lot of saved challenge code loads again in full', async ({ page }) => {
    // One challenge may keep up to 100 KB, and all of them share one key.
    const big = JSON.stringify({ 'plant-finder': { files: { 'a.js': 'x'.repeat(98_000) } }, 'lights-out': { files: { 'b.js': '\u00e9'.repeat(98_000) } } });
    const many = JSON.stringify(Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`c${i}`, 'y'.repeat(99_000)])));
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await page.evaluate(([a, b]) => { localStorage.setItem('casebook-challenges-v1', a); localStorage.setItem('casebook-dsa-v1', b); }, [big, many]);
    await page.locator('#casebook-prefs-btn').click();
    await page.locator('#casebook-prefs-menu .casey-panel__more summary').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#casebook-prefs-menu [data-casebook-export]').click(),
    ]);
    const file = require('fs').readFileSync(await download.path());
    expect(file.length).toBeGreaterThan(500_000);
    await page.evaluate(() => localStorage.clear());
    page.once('dialog', (d) => d.accept());
    await Promise.all([
      page.waitForEvent('load'),
      page.locator('#casebook-prefs-menu [data-casebook-import-input]').setInputFiles({ name: 'progress.json', mimeType: 'application/json', buffer: file }),
    ]);
    expect(await page.evaluate(() => localStorage.getItem('casebook-challenges-v1'))).toBe(big);
    expect(await page.evaluate(() => localStorage.getItem('casebook-dsa-v1'))).toBe(many);
  });

  test('a file that would lose part of itself is refused and nothing on the device changes', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await page.evaluate(() => localStorage.setItem('casebook-challenges-v1', '{"kept":1}'));
    await page.locator('#casebook-prefs-btn').click();
    const file = { app: 'frontendcasebook', version: 1, data: { theme: 'dark', 'casebook-challenges-v1': JSON.stringify('z'.repeat(2_100_000)) } };
    await page.locator('#casebook-prefs-menu [data-casebook-import-input]').setInputFiles({
      name: 'progress.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)),
    });
    await expect(page.locator('#casebook-prefs-menu [data-casebook-file-status]')).toHaveText(/too large/);
    expect(await page.evaluate(() => localStorage.getItem('casebook-challenges-v1'))).toBe('{"kept":1}');
  });

  test('a file that is not a progress file is refused with a message', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await page.locator('#casebook-prefs-btn').click();
    await page.locator('#casebook-prefs-menu [data-casebook-import-input]').setInputFiles({
      name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other","data":{}}'),
    });
    await expect(page.locator('#casebook-prefs-menu [data-casebook-file-status]')).toHaveText(/isn’t a Casebook progress file/);
  });
});
