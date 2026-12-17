import { test, expect } from '@playwright/test';
import { resetCasebookStorage } from './helpers';

test.describe('Casey voice playback', () => {
  test.beforeEach(async ({ page }) => {
    await resetCasebookStorage(page);
  });

  test('clicking Listen requests the pre-generated audio file for the visible chapter and tone', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/assets/casey/voice/')) audioRequests.push(r.url());
    });

    await page.goto('/key-prop-identity/');
    const voiceBtn = page.locator('.casey-coach__voice').first();
    await expect(voiceBtn).toBeVisible();
    await expect(voiceBtn).toHaveAccessibleName('Listen');

    await voiceBtn.click();
    await expect(voiceBtn).toHaveAccessibleName('Pause');
    await expect(page.locator('.casey-coach__now').first()).toHaveText('Playing chapter 1 of 9');

    // Request events reach the test process asynchronously; poll instead of reading once.
    await expect.poll(() => audioRequests.length).toBe(1);
    expect(audioRequests[0]).toContain('key-prop-identity/hook-junior.mp3');
  });

  test('Pause holds the place, Resume carries on from it, Stop goes back to the start', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/assets/casey/voice/')) audioRequests.push(r.url());
    });
    await page.goto('/key-prop-identity/');
    const voiceBtn = page.locator('.casey-coach__voice').first();
    const stopBtn = page.locator('.casey-coach__voice-all').first();
    const status = page.locator('.casey-coach__now').first();

    await voiceBtn.click();
    await expect(voiceBtn).toHaveAccessibleName('Pause');
    await expect.poll(() => audioRequests.length).toBeGreaterThan(0);

    await voiceBtn.click();
    await expect(voiceBtn).toHaveAccessibleName('Resume');
    await expect(status).toHaveText('Paused, chapter 1 of 9');

    const requested = audioRequests.length;
    await voiceBtn.click();
    await expect(voiceBtn).toHaveAccessibleName('Pause');
    expect(audioRequests.slice(requested).every((u) => u.includes('hook-junior'))).toBe(true);

    await expect(stopBtn).toHaveAccessibleName('Stop');
    await stopBtn.click();
    await expect(voiceBtn).toHaveAccessibleName('Listen');
    await expect(stopBtn).toHaveAccessibleName('Listen to whole case');
  });

  test('Listen in a chapter with no recording plays the nearest one before it', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/assets/casey/voice/')) audioRequests.push(r.url());
    });
    await page.goto('/key-prop-identity/');
    const fourth = page.locator('.case-chapters').first().getByRole('link', { name: 'Stable, unique keys from your data' });
    await fourth.click();
    await expect(fourth).toHaveAttribute('aria-current', 'location');
    await page.locator('.casey-coach__voice').first().click();
    await expect.poll(() => audioRequests[0] ?? '').toContain('key-prop-identity/concept-junior.mp3');
  });

  test('falls back gracefully when the pre-generated audio file is missing', async ({ page }) => {
    // Record speechSynthesis.speak calls instead of asserting the button
    // stays "speaking" for some duration: CI's headless Chromium has no
    // TTS voices installed, so an utterance can error/end essentially
    // immediately — correct behavior when nothing can actually speak, not
    // a bug. What actually matters here is that the fallback path fires
    // and nothing throws, not how long a voice-less utterance "runs".
    await page.addInitScript(() => {
      (window as any).__speakCalls = 0;
      const realSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak = (utterance) => {
        (window as any).__speakCalls++;
        return realSpeak(utterance);
      };
    });
    await page.route('**/assets/casey/voice/**', (route) => route.fulfill({ status: 404 }));

    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto('/key-prop-identity/');
    const voiceBtn = page.locator('.casey-coach__voice').first();
    await voiceBtn.click();

    await expect.poll(() => page.evaluate(() => (window as any).__speakCalls)).toBeGreaterThan(0);
    expect(pageErrors).toEqual([]);

    // Whatever state speechSynthesis leaves it in, the button must reflect
    // a real, stable value — not stuck, not throwing.
    await expect(voiceBtn).toHaveAccessibleName(/^(Listen|Pause)$/);
  });

  test('"listen to whole case" starts with the first chapter and is visible when multiple voice chapters exist', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/assets/casey/voice/')) audioRequests.push(r.url());
    });

    await page.goto('/key-prop-identity/'); // has hook/concept/demo/takeaway voice content
    const allBtn = page.locator('.casey-coach__voice-all').first();
    await expect(allBtn).toBeVisible();
    await expect(allBtn).toHaveAccessibleName('Listen to whole case');

    await allBtn.click();
    await expect(allBtn).toHaveAccessibleName('Stop');
    await expect(page.locator('.casey-coach__now').first()).toHaveText('Playing whole case, 1 of 9');

    await expect.poll(() => audioRequests[0] ?? '').toContain('key-prop-identity/hook-junior.mp3');
  });

  test('stopping "listen to whole case" mid-sequence prevents the next chapter from starting', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/assets/casey/voice/')) audioRequests.push(r.url());
    });

    await page.goto('/key-prop-identity/');
    const allBtn = page.locator('.casey-coach__voice-all').first();
    await allBtn.click();
    await expect(allBtn).toHaveAccessibleName('Stop');

    // Stop immediately — this is exactly the race the shared playToken
    // guard exists for: a naive implementation could still let the
    // in-flight chapter's completion handler queue up the next one.
    await allBtn.click();
    await expect(allBtn).toHaveAccessibleName('Listen to whole case');

    // Give a real second chapter every chance to have started if the stop
    // leaked — it must not have.
    await page.waitForTimeout(1500);
    expect(audioRequests).toHaveLength(1);
    expect(audioRequests[0]).toContain('hook-junior.mp3');
  });

  test('Pause works on "listen to whole case" too, and keeps the sequence', async ({ page }) => {
    await page.goto('/key-prop-identity/');
    const allBtn = page.locator('.casey-coach__voice-all').first();
    const oneBtn = page.locator('.casey-coach__voice').first();

    await allBtn.click();
    await oneBtn.click();
    await expect(oneBtn).toHaveAccessibleName('Resume');
    await expect(page.locator('.casey-coach__now').first()).toHaveText('Whole case paused, 1 of 9');
    await oneBtn.click();
    await expect(page.locator('.casey-coach__now').first()).toHaveText('Playing whole case, 1 of 9');
  });
});
