import { readFileSync } from 'fs';
import { join } from 'path';
import { test, expect } from '@playwright/test';
import { resetCasebookStorage, waitForCaseyCompanion } from './helpers';

const CASE = '/key-prop-identity/';

test.describe('Casey delight', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
    await page.addInitScript(() => {
      (window as any).__osc = 0;
      const orig = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        (window as any).__osc++;
        return orig.call(this);
      };
    });
  });

  test('Talking Casey moves with the voice and stops when switched off', async ({ page }) => {
    await page.goto(CASE);
    await waitForCaseyCompanion(page);
    await page.locator('.casey-coach__voice').first().click();
    await expect(page.locator('.casey-talking').first()).toBeAttached();
    await expect
      .poll(() => page.evaluate(() => Math.max(0, ...[...document.querySelectorAll<HTMLElement>('.casey-talking')].map((f) => parseFloat(f.style.getPropertyValue('--casey-talk')) || 0))))
      .toBeGreaterThan(0.05);

    await page.locator('#casebook-prefs-btn').click();
    await page.locator('#casebook-prefs-menu [data-casebook-pref="talking"]').click();
    await expect(page.locator('.casey-talking')).toHaveCount(0);
  });

  test('Talking Casey opens its mouth with the voice and gives the chapter pose back on stop', async ({ page }) => {
    await page.goto(CASE);
    await waitForCaseyCompanion(page);
    const head = page.locator('.casey-coach__avatar-frame img.casey-avatar-frame__img').first();
    const voice = page.locator('.casey-coach__voice').first();
    await voice.click();
    const src = () => head.getAttribute('src');
    await expect.poll(src, { intervals: [40], timeout: 10_000 }).toMatch(/\/talk\.webp/);
    await expect.poll(src, { intervals: [40], timeout: 10_000 }).toMatch(/\/idle\.webp/);

    await page.locator('.casey-coach__voice-all').first().click();
    await expect(page.locator('.casey-talking')).toHaveCount(0);
    const pose = await page.locator('.casey-coach__card').first().getAttribute('data-casey-state');
    await expect(head).toHaveAttribute('src', new RegExp(`/${pose}\\.webp`));
    expect(pose).not.toBe('talk');
  });

  test('turning sound effects on plays a short chime, turning them off is silent', async ({ page }) => {
    await page.goto('/cases/');
    await waitForCaseyCompanion(page);
    await page.locator('#casebook-prefs-btn').click();
    const sounds = page.locator('#casebook-prefs-menu [data-casebook-pref="sounds"]');
    await sounds.click();
    await expect(sounds).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => (window as any).__osc)).toBe(2);
    await sounds.click();
    expect(await page.evaluate(() => (window as any).__osc)).toBe(2);
  });

  test('finishing a first case sparkles and plays the milestone chime when sounds are on', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('casebook-prefs-v1', JSON.stringify({ sounds: true }));
      new MutationObserver((records) => {
        if (records.some((r) => [...r.addedNodes].some((n) => (n as Element).classList?.contains('casey-burst')))) (window as any).__sparkled = true;
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(CASE);
    await waitForCaseyCompanion(page);
    await page.mouse.move(400, 360);
    for (let i = 0; i < 80; i++) {
      await page.mouse.wheel(0, 250);
      await page.waitForTimeout(40);
    }
    await expect.poll(() => page.evaluate(() => (window as any).__sparkled === true), { timeout: 8000 }).toBe(true);
    expect(await page.evaluate(() => (window as any).__osc)).toBe(4);
    await expect(page.locator('.casey-burst')).toHaveCount(0);
  });

  test('Casey naps after two quiet minutes and perks up on a key press', async ({ page }) => {
    await page.clock.install();
    await page.goto(CASE);
    await waitForCaseyCompanion(page);
    const avatar = page.locator('[data-casey-avatar]').first();
    await expect(avatar).toHaveClass(/casey-breathing/, { timeout: 15_000 });
    await page.clock.runFor(126_000);
    await expect(avatar).toHaveAttribute('src', /\/sleep\.webp/);
    await page.keyboard.press('Shift');
    await page.clock.runFor(500);
    await expect(avatar).toHaveAttribute('src', /\/perk\.webp/);
  });

  test('a blink does not cut the wake-up perk short', async ({ page }) => {
    const cfg = JSON.parse(readFileSync(join(__dirname, '../../src/assets/casey/casey-interactions.json'), 'utf8'));
    for (const rule of cfg.interactions) if (rule.id === 'blink') Object.assign(rule, { intervalMsMin: 100, intervalMsMax: 100, durationMs: 1 });
    await page.route('**/casey-interactions.json', (route) => route.fulfill({ json: cfg }));
    await page.clock.install();
    await page.goto(CASE);
    await waitForCaseyCompanion(page);
    const avatar = page.locator('[data-casey-avatar]').first();
    await expect(avatar).toHaveClass(/casey-breathing/, { timeout: 15_000 });
    await page.clock.runFor(126_000);
    await expect(avatar).toHaveAttribute('src', /\/sleep\.webp/);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
    await page.keyboard.press('Shift');
    await page.clock.runFor(1_000);
    await expect(avatar).toHaveAttribute('src', /\/perk\.webp/);
    await page.clock.runFor(500);
    await expect(avatar).not.toHaveAttribute('src', /\/perk\.webp/);
  });
});
