import { test as base, expect } from '@playwright/test';
import fs from 'fs';
import { createRequire } from 'module';

const axe = fs.readFileSync(createRequire(__filename).resolve('axe-core/axe.min.js'), 'utf8');

// A click before the scene script attaches is lost, so every visit waits for it.
const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      if (await page.locator('[data-study] [data-scene]').count()) await page.locator('[data-study][data-ready]').waitFor({ state: 'attached' });
      return response;
    };
    await use(page);
  },
});

for (const study of ['message-ticks', 'adaptive-video', 'pending-payment', 'branching-chat', 'not-interested', 'moving-car', 'short-video', 'push-notifications', 'resume-playback', 'typing-indicator', 'endless-feed', 'read-position', 'match-found', 'home-rows', 'video-grid', 'voice-interrupt', 'deep-link', 'live-cursors', 'call-controls', 'seek-preview', 'link-preview', 'stories', 'co-editing', 'live-comments', 'photo-upload', 'card-field', 'like-button', 'pull-to-refresh', 'map-pan-and-zoom', 'one-time-code', 'search-suggestions', 'streamed-answer', 'artwork-per-viewer', 'bank-round-trip', 'arrival-estimate', 'masonry-board', 'block-editor', 'code-suggestions', 'remote-play', 'cart-merge', 'delete-account', 'translate-post', 'undo-send', 'price-chart', 'offline-downloads', 'passkey-sign-in', 'resumable-upload', 'streamed-first-screen']) for (const size of [{ width: 280, height: 653 }, { width: 375, height: 812 }, { width: 1440, height: 900 }, { width: 844, height: 390 }, { width: 2560, height: 1440 }]) {
  test(`${study} plays every beat inside the screen at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto(`/studies/${study}/`);
    await page.getByRole('button', { name: 'Play the study' }).click();
    const player = page.getByRole('dialog');
    const total = Number((await player.locator('[data-count]').innerText()).split('/')[1]);
    expect(total).toBe(await page.locator('[data-beat]').count());
    for (let i = 0; i < total; i += 1) {
      await expect(player.locator('[data-count]')).toHaveText(`${i + 1} / ${total}`);
      await expect(player.locator('[data-next]')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      // Full size, the part in question in view, and the scene resting on the sentence.
      await expect.poll(() => page.evaluate(() => {
        const stage = document.querySelector('[data-stage]')!.getBoundingClientRect();
        const scene = document.querySelector('dialog [data-scene]')!;
        const all = scene.getBoundingClientRect();
        const r = (scene.querySelector('.is-spot') || scene).getBoundingClientRect();
        const lane = scene.querySelector('.scene__lane')!.getBoundingClientRect();
        return [
          getComputedStyle(scene).transform !== 'none' && 'scaled',
          (r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1) && 'target starts outside',
          r.bottom > stage.bottom + 1 && !(r.height > stage.height - 16 && r.top <= stage.top + 12) && 'target ends outside',
          all.height <= stage.height && all.bottom < stage.bottom - 12 && 'gap above the sentence',
          innerWidth >= 900 && lane.left < all.left + all.width / 2 && 'log is not beside the product',
        ].filter(Boolean).join(', ');
      }), { message: `beat ${i + 1}` }).toBe('');
      if (i < total - 1) await player.locator('[data-next]').click();
    }
    await page.keyboard.press('ArrowLeft');
    await player.getByRole('button', { name: 'Close the study' }).click();
    await expect(page.locator('[data-study-home] [data-scene]')).toBeVisible();
  });
}

for (const study of ['message-ticks', 'adaptive-video', 'pending-payment', 'branching-chat', 'not-interested', 'moving-car', 'short-video', 'push-notifications', 'resume-playback', 'typing-indicator', 'endless-feed', 'read-position', 'match-found', 'home-rows', 'video-grid', 'voice-interrupt', 'deep-link', 'live-cursors', 'call-controls', 'seek-preview', 'link-preview', 'stories', 'co-editing', 'live-comments', 'photo-upload', 'card-field', 'like-button', 'pull-to-refresh', 'map-pan-and-zoom', 'one-time-code', 'search-suggestions', 'streamed-answer', 'artwork-per-viewer', 'bank-round-trip', 'arrival-estimate', 'masonry-board', 'block-editor', 'code-suggestions', 'remote-play', 'cart-merge', 'delete-account', 'translate-post', 'undo-send', 'price-chart', 'offline-downloads', 'passkey-sign-in', 'resumable-upload', 'streamed-first-screen']) for (const theme of ['light', 'dark']) {
  test(`${study}: the open player passes axe in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/studies/${study}/`);
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await page.getByRole('button', { name: 'Play the study' }).click();
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
    await page.addScriptTag({ content: axe });
    const found = await page.evaluate(async () => (await (window as any).axe.run('dialog.player', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map((v: any) => `${v.id}: ${v.nodes[0].target.join(' ')}`));
    expect(found).toEqual([]);
  });
}

test('the live phones show the duplicate that a new id causes', async ({ page }) => {
  await page.goto('/studies/message-ticks/');
  await page.getByLabel('Same id on retry').uncheck();
  await page.getByRole('button', { name: 'Lose the next reply' }).click();
  await page.getByRole('button', { name: 'Send' }).click();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('[data-friend] .msg')).toHaveCount(2);
});

test('long and hostile text stays inside the phone', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  await page.goto('/studies/message-ticks/');
  const box = page.getByRole('textbox', { name: 'Message' });
  await box.fill('x'.repeat(300));
  await page.getByRole('button', { name: 'Send' }).click();
  await box.fill('<img src=x onerror=alert(1)> नमस्ते 👩‍👩‍👧 ' + 'word '.repeat(40));
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('[data-chat] img')).toHaveCount(0);
  const clipped = await page.locator('[data-scene] .phone, [data-scene] .phone > *').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className));
  expect(clipped).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('the story reads without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/studies/message-ticks/');
  await expect(page.getByText('She taps Send just as the train goes into a tunnel.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play the study' })).toBeHidden();
  await context.close();
});

const open = async (page) => {
  await page.goto('/studies/message-ticks/');
  await page.getByRole('button', { name: 'Play the study' }).click();
  return page.getByRole('dialog');
};

test('a swipe over the chat turns the beat', async ({ page }) => {
  const player = await open(page);
  const chat = player.locator('[data-chat]');
  await chat.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 300 });
  await chat.dispatchEvent('pointerup', { pointerType: 'touch', clientX: 100 });
  await expect(player.locator('[data-count]')).toHaveText(/^2 /);
});

test('each principle leaves a numbered hotspot that goes back to it', async ({ page }) => {
  const player = await open(page);
  await player.getByRole('button', { name: 'In order' }).click();
  const spots = player.locator('.hotspot');
  await expect(spots).toHaveCount(2);
  const dot = player.getByRole('button', { name: 'Principle 1: Save before you send.' });
  await dot.focus();
  await expect.poll(() => dot.evaluate((el) => {
    const stage = document.querySelector('[data-stage]')!;
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    return r.top >= s.top && r.bottom <= s.bottom && r.left >= s.left && r.right <= s.right;
  })).toBe(true);
  await page.keyboard.press('Enter');
  await expect(player.locator('[data-next]')).toBeFocused();
  await expect(player.locator('[data-chapter]')).toHaveText('The clock');
  await expect(spots).toHaveCount(1);
  await player.getByRole('button', { name: 'Close the study' }).click();
  await expect(page.locator('.hotspot')).toHaveCount(0);
});

test('the checklist counts what the reader ticks', async ({ page }) => {
  await page.goto('/studies/message-ticks/');
  const boxes = page.locator('[data-checklist] input');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect(page.locator('[data-score]')).toHaveText(`Your app does 2 of ${await boxes.count()}.`);
});

test('the player still works at 200% text', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const player = await open(page);
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  await player.locator('[data-next]').click();
  await expect(player.locator('[data-next]')).toBeInViewport({ ratio: 1 });
  await expect(player.getByRole('button', { name: 'Close the study' })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

const runOutbox = async (page, code?: string) => {
  await page.goto('/studies/message-ticks/build/');
  if (code !== undefined) await page.getByRole('textbox', { name: 'outbox.js' }).fill(code);
  await page.getByRole('button', { name: 'Run checks' }).click();
  return page.locator('[data-summary]');
};
const outbox = (name: string) => fs.readFileSync(`src/_includes/study-code/outbox-${name}.js`, 'utf8');

test('the broken outbox fails in the page, and the fix passes', async ({ page }) => {
  await expect(await runOutbox(page)).toHaveText('0 of 5 checks pass.');
  await expect(await runOutbox(page, outbox('fixed'))).toHaveText('5 of 5 checks pass.');
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('textbox', { name: 'outbox.js' })).toHaveValue(outbox('broken'));
});

test('code that never ends or cannot be read says so', async ({ page }) => {
  await expect(await runOutbox(page, 'function createOutbox() { while (true) {} }')).toContainText('Stopped after 3 seconds');
  await expect(await runOutbox(page, 'function createOutbox( {')).toContainText('Could not read the code');
});

test('a predict card opens its answer', async ({ page }) => {
  await page.goto('/studies/message-ticks/build/');
  await page.getByText('She types two messages in a tunnel').click();
  await expect(page.getByText('Both, once each, in the order she typed them.')).toBeVisible();
});

test('the last beat leads to a checklist in the player, and closing puts it back', async ({ page }) => {
  const player = await open(page);
  await player.getByRole('button', { name: 'What not to trust' }).click();
  for (let i = 0; i < 6; i += 1) {
    if ((await player.locator('[data-count]').innerText()) === 'Done') break;
    await player.locator('[data-next]').click();
  }
  await expect(player.locator('[data-count]')).toHaveText('Done');
  await player.locator('[data-checklist] input').first().check();
  await expect(player.locator('[data-score]')).toHaveText(/^Your app does 1 of /);
  await expect(player.getByRole('link', { name: 'Build it yourself' })).toBeVisible();
  await player.locator('[data-back]').click();
  await expect(player.locator('[data-scene]')).toBeVisible();
  await player.locator('[data-next]').click();
  await player.getByRole('button', { name: 'Try it yourself' }).click();
  await expect(page.locator('[data-study-home] [data-scene]')).toBeVisible();
  await expect(page.locator('[data-recap] [data-checklist] input').first()).toBeChecked();
});

test('the live video goes soft on a weak signal and freezes when it cannot adapt', async ({ page }) => {
  await page.goto('/studies/adaptive-video/');
  const skip = page.getByRole('button', { name: 'Skip 10 seconds' });
  const quality = page.locator('[data-quality]');
  for (let i = 0; i < 2; i += 1) await skip.click();
  await expect(quality).toHaveText('Playing 720p');
  await page.getByLabel('Weak signal').check();
  for (let i = 0; i < 4; i += 1) await skip.click();
  await expect(quality).toHaveText(/^Playing (432|540)p$/);
  await page.getByRole('button', { name: 'Start again' }).click();
  for (let i = 0; i < 2; i += 1) await skip.click();
  await page.getByLabel('Always 720p').check();
  await page.getByLabel('Weak signal').check();
  for (let i = 0; i < 5; i += 1) await skip.click();
  await expect(page.locator('[data-lane]')).toContainText('screen froze');
});

test('play moves the video on and pause holds it', async ({ page }) => {
  await page.goto('/studies/adaptive-video/');
  const seconds = page.locator('[data-seconds]');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(seconds).not.toHaveText('0 s');
  await page.getByRole('button', { name: 'Pause' }).click();
  const held = await seconds.innerText();
  await page.waitForTimeout(400);
  await expect(seconds).toHaveText(held);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(seconds).toHaveText('0 s');
});

test('the broken picker passes one check in the page, and the fix passes all five', async ({ page }) => {
  await page.goto('/studies/adaptive-video/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('1 of 5 checks pass.');
  await page.getByRole('textbox', { name: 'pickQuality.js' }).fill(fs.readFileSync('src/_includes/study-code/video-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('5 of 5 checks pass.');
});

test('the closing instructions freeze the video when followed as written', async ({ page }) => {
  await page.goto('/studies/adaptive-video/');
  const skip = page.getByRole('button', { name: 'Skip 10 seconds' });
  const lane = page.locator('[data-lane]');
  await page.getByLabel('Jumpy').check();
  for (let i = 0; i < 3; i += 1) await skip.click();
  await page.getByRole('button', { name: 'Start again' }).click();
  await page.getByLabel('Always 720p').check();
  await page.getByLabel('Weak signal').check();
  for (let i = 0; i < 4; i += 1) await skip.click();
  await expect(lane).toContainText('screen froze');
});

test('every principle dot can be clicked', async ({ page }) => {
  const player = await open(page);
  for (const study of ['message-ticks', 'adaptive-video', 'pending-payment', 'branching-chat', 'not-interested', 'moving-car', 'short-video', 'push-notifications', 'resume-playback', 'typing-indicator', 'endless-feed', 'read-position', 'match-found', 'home-rows', 'video-grid', 'voice-interrupt', 'deep-link', 'live-cursors', 'call-controls', 'seek-preview', 'link-preview', 'stories', 'co-editing', 'live-comments', 'photo-upload', 'card-field', 'like-button', 'pull-to-refresh', 'map-pan-and-zoom', 'one-time-code', 'search-suggestions', 'streamed-answer', 'artwork-per-viewer', 'bank-round-trip', 'arrival-estimate', 'masonry-board', 'block-editor', 'code-suggestions', 'remote-play', 'cart-merge', 'delete-account', 'translate-post', 'undo-send', 'price-chart', 'offline-downloads', 'passkey-sign-in', 'resumable-upload', 'streamed-first-screen']) {
    await page.goto(`/studies/${study}/`);
    await page.getByRole('button', { name: 'Play the study' }).click();
    await player.locator('[data-bar] button').last().click();
    const boxes = await player.locator('.hotspot').evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
    }));
    expect(boxes.length, study).toBeGreaterThan(1);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y), `${study} dots`).toBeGreaterThanOrEqual(a.w - 1)));
  }
});

test('the phone Send button is still drawn as a button', async ({ page }) => {
  await page.goto('/studies/message-ticks/');
  await expect(page.locator('.phone__composer button')).toHaveCSS('cursor', 'pointer');
});

test('the closing instructions take the money twice, then once with the id reused', async ({ page }) => {
  await page.goto('/studies/pending-payment/');
  const scene = page.locator('[data-scene]');
  const taken = scene.locator('[data-taken]');
  const attempt = async () => {
    await scene.getByLabel('Reply lost').check();
    await scene.getByRole('button', { name: 'Pay ₹480' }).click();
    await scene.getByLabel('Nothing wrong').check();
    await scene.getByRole('button', { name: 'Try again' }).click();
  };
  await attempt();
  await expect(taken).toHaveText('₹960 taken, 2 times for one ticket');
  await scene.getByRole('button', { name: 'Start again' }).click();
  await scene.getByLabel('Save the payment id and reuse it').check();
  await attempt();
  await expect(taken).toHaveText('₹480 taken');
  await expect(scene.locator('[data-state]')).toHaveText('Paid. Your ticket is ready.');
});

test('the honest screen offers no second payment and finds the answer after a restart', async ({ page }) => {
  await page.goto('/studies/pending-payment/');
  const scene = page.locator('[data-scene]');
  await scene.getByLabel('Say “checking”, not “failed”').check();
  await scene.getByLabel('Save the payment id and reuse it').check();
  await scene.getByLabel('Reply lost').check();
  await scene.getByRole('button', { name: 'Pay ₹480' }).click();
  await expect(scene.getByRole('button', { name: /^Pay|Try again/ })).toHaveCount(0);
  await scene.getByRole('button', { name: 'Close app' }).click();
  await scene.getByLabel('Nothing wrong').check();
  await scene.getByRole('button', { name: 'Open app' }).click();
  await expect(scene.locator('[data-state]')).toHaveText('Paid. Your ticket is ready.');
  await expect(scene.locator('[data-taken]')).toHaveText('₹480 taken');
});

test('the broken checkout passes two checks in the page, and the fix passes all seven', async ({ page }) => {
  await page.goto('/studies/pending-payment/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('2 of 7 checks pass.');
  await page.getByRole('textbox', { name: 'checkout.js' }).fill(fs.readFileSync('src/_includes/study-code/checkout-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('7 of 7 checks pass.');
});

test('the closing instructions lose the first trip, then keep both', async ({ page }) => {
  await page.goto('/studies/branching-chat/');
  const scene = page.locator('[data-scene]');
  const press = (name: string) => scene.getByRole('button', { name, exact: true }).click();
  const trip = async () => {
    await press('Ask about Lisbon');
    await press('Reply arrives');
    await press('Edit to Kyoto');
    await press('Reply arrives');
  };
  await trip();
  await expect(scene.locator('[data-chat]')).not.toContainText('Alfama, day 2');
  await expect(scene.getByRole('button', { name: 'Previous version' })).toHaveCount(0);
  await press('Start again');
  for (const box of ['Keep old versions', 'Send only the branch on screen', 'A reply goes to its own question']) await scene.getByLabel(box).check();
  await trip();
  await press('Previous version');
  await expect(scene.locator('[data-chat]')).toContainText('Day 1 Alfama, day 2 Belém, day 3 Sintra.');
});

test('the flat thread passes two checks in the page, and the tree passes all six', async ({ page }) => {
  await page.goto('/studies/branching-chat/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('2 of 6 checks pass.');
  await page.getByRole('textbox', { name: 'thread.js' }).fill(fs.readFileSync('src/_includes/study-code/thread-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('6 of 6 checks pass.');
});

test('switching version keeps the switcher in view', async ({ page }) => {
  await page.goto('/studies/branching-chat/');
  const scene = page.locator('[data-scene]');
  const press = (name: string) => scene.getByRole('button', { name, exact: true }).click();
  await scene.getByLabel('Keep old versions').check();
  for (const name of ['Ask about Lisbon', 'Reply arrives', 'Ask about food', 'Reply arrives', 'Edit to Kyoto', 'Reply arrives']) await press(name);
  await press('Previous version');
  await expect.poll(() => scene.locator('[data-chat]').evaluate((chat) => {
    const box = chat.getBoundingClientRect();
    const pick = chat.querySelector('.msg__versions')!.getBoundingClientRect();
    return pick.top >= box.top - 1 && pick.bottom <= box.bottom + 1;
  })).toBe(true);
});

test('every link on the study pages goes somewhere', async ({ page, request }) => {
  test.slow();
  const studies = ['message-ticks', 'adaptive-video', 'pending-payment', 'branching-chat', 'not-interested', 'moving-car', 'short-video', 'push-notifications', 'resume-playback', 'typing-indicator', 'endless-feed', 'read-position', 'match-found', 'home-rows', 'video-grid', 'voice-interrupt', 'deep-link', 'live-cursors', 'call-controls', 'seek-preview', 'link-preview', 'stories', 'co-editing', 'live-comments', 'photo-upload', 'card-field', 'like-button', 'pull-to-refresh', 'map-pan-and-zoom', 'one-time-code', 'search-suggestions', 'streamed-answer', 'artwork-per-viewer', 'bank-round-trip', 'arrival-estimate', 'masonry-board', 'block-editor', 'code-suggestions', 'remote-play', 'cart-merge', 'delete-account', 'translate-post', 'undo-send', 'price-chart', 'offline-downloads', 'passkey-sign-in', 'resumable-upload', 'streamed-first-screen'];
  const links = new Set<string>();
  for (const path of ['/studies/', ...studies.flatMap((s) => [`/studies/${s}/`, `/studies/${s}/build/`])]) {
    await page.goto(path);
    for (const href of await page.locator('article a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) links.add(href);
  }
  const broken: string[] = [];
  for (const href of links) if (!(await request.get(href)).ok()) broken.push(href);
  expect(broken).toEqual([]);
});

for (const width of [375, 1440]) test(`the whole first thread is in view after switching back at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/studies/branching-chat/');
  const scene = page.locator('[data-scene]');
  const press = (name: string) => scene.getByRole('button', { name, exact: true }).click();
  await scene.getByLabel('Keep old versions').check();
  for (const name of ['Ask about Lisbon', 'Reply arrives', 'Ask about food', 'Reply arrives', 'Edit to Kyoto', 'Reply arrives', 'Previous version']) await press(name);
  expect(await scene.locator('[data-chat]').evaluate((c) => c.scrollHeight - c.clientHeight)).toBeLessThanOrEqual(1);
});

test('a reply still on its way is not shown under the other thread, and arrives out of sight', async ({ page }) => {
  await page.goto('/studies/branching-chat/');
  const scene = page.locator('[data-scene]');
  const press = (name: string) => scene.getByRole('button', { name, exact: true }).click();
  for (const box of ['Keep old versions', 'Send only the branch on screen', 'A reply goes to its own question']) await scene.getByLabel(box).check();
  for (const name of ['Ask about Lisbon', 'Reply arrives', 'Edit to Kyoto', 'Previous version']) await press(name);
  await expect(scene.locator('[data-chat]')).not.toContainText('Writing');
  await press('Reply arrives');
  await expect(scene.locator('[data-chat]')).not.toContainText('Higashiyama');
  await expect(scene.locator('[data-tree]')).toContainText('Higashiyama');
});

for (const [study, first] of [['branching-chat', 'Ask about Lisbon'], ['pending-payment', 'Pay ₹480'], ['not-interested', 'Not interested'], ['moving-car', 'Skip 5 seconds'], ['short-video', 'Swipe up'], ['push-notifications', 'Tell me when they are back'], ['resume-playback', 'Watch 32 minutes on the phone'], ['typing-indicator', 'Type a reply'], ['endless-feed', 'Scroll down 40 posts'], ['read-position', '4 messages arrive'], ['match-found', 'Four players are found'], ['home-rows', 'Open the app'], ['video-grid', '12 more people join'], ['voice-interrupt', 'Ask for the recipe'], ['deep-link', 'Tap the link'], ['live-cursors', 'Ines scrolls along'], ['call-controls', 'Plug in a headset'], ['seek-preview', 'Drag to the sauce'], ['link-preview', 'Send the link'], ['stories', '4 seconds pass'], ['co-editing', 'Both type at the end'], ['live-comments', 'Sana asks a question'], ['photo-upload', 'Choose the loaf photo'], ['card-field', 'Type the holiday card, with a slip'], ['like-button', 'Tap the heart'], ['pull-to-refresh', 'Scroll down and read'], ['map-pan-and-zoom', 'Flick the map east'], ['one-time-code', 'Copy and paste the code'], ['search-suggestions', 'Type peanut'], ['streamed-answer', 'Ask the question'], ['artwork-per-viewer', 'Open Kestrel'], ['bank-round-trip', 'Pay for the boots'], ['arrival-estimate', 'Order the dumplings'], ['masonry-board', 'Open the board'], ['block-editor', 'Press Enter'], ['code-suggestions', 'Stop typing for a moment'], ['remote-play', 'Pause on both at once'], ['cart-merge', 'Sign in with a new item'], ['delete-account', 'Cancel the plan'], ['translate-post', 'Open a short post'], ['undo-send', 'Send and close the tab'], ['price-chart', 'A busy second'], ['offline-downloads', 'Lose signal at 90%'], ['passkey-sign-in', 'Close the passkey prompt'], ['resumable-upload', 'Lose wifi at 90%'], ['streamed-first-screen', 'Wait on slow reviews']] as const) {
  test(`${study} keeps keyboard focus in the demo when a button goes away`, async ({ page }) => {
    await page.goto(`/studies/${study}/`);
    await page.locator('[data-scene]').getByRole('button', { name: first }).press('Enter');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[data-scene] button'))).toBe(true);
  });
}

test('a late page brings the score back, and checking each post stops it', async ({ page }) => {
  await page.goto('/studies/not-interested/');
  const scene = page.locator('[data-scene]');
  const press = (name: string) => scene.getByRole('button', { name, exact: true }).click();
  const feed = scene.locator('[data-feed]');
  await scene.getByLabel('Delete queued posts like it').check();
  await scene.getByRole('button', { name: 'Scroll on', exact: true }).click();
  await press('Not interested');
  await press('Page arrives');
  await press('Scroll on');
  await press('Scroll on');
  await expect(feed).toContainText('Shown after he said no');
  await press('Start again');
  await scene.getByLabel('Check each post before showing it').check();
  for (const name of ['Scroll on', 'Not interested', 'Page arrives', 'Scroll on', 'Scroll on']) await press(name);
  await expect(feed).not.toContainText('Shown after he said no');
  await expect(feed).toContainText('Street drummer');
});

test('the broken feed passes one check in the page, and the fixed one passes all seven', async ({ page }) => {
  await page.goto('/studies/not-interested/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('1 of 7 checks pass.');
  await page.getByRole('textbox', { name: 'feed.js' }).fill(fs.readFileSync('src/_includes/study-code/feed-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('7 of 7 checks pass.');
});

test('the shown preview solution passes its checks when pasted', async ({ page }) => {
  await page.goto('/studies/link-preview/build/');
  await page.locator('.study-fix summary').click();
  await page.locator('.study-lab textarea').fill((await page.locator('.study-fix code').textContent()) ?? '');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('6 of 6 checks pass.');
});

test('the link preview announces what the chat showed', async ({ page }) => {
  await page.goto('/studies/link-preview/');
  const scene = page.locator('[data-study-home] [data-scene]');
  await scene.getByRole('button', { name: 'Send the link' }).click();
  await expect(scene.locator('[data-say]')).toHaveText('The chat shows “Bela\'s”');
});

test('each exercise page asks design round questions and opens one answer', async ({ page }) => {
  for (const study of ['message-ticks', 'adaptive-video', 'pending-payment', 'branching-chat', 'not-interested', 'moving-car', 'short-video', 'push-notifications', 'resume-playback', 'typing-indicator', 'endless-feed', 'read-position', 'match-found', 'home-rows', 'video-grid', 'voice-interrupt', 'deep-link', 'live-cursors', 'call-controls', 'seek-preview', 'link-preview', 'stories', 'co-editing', 'live-comments', 'photo-upload', 'card-field', 'like-button', 'pull-to-refresh', 'map-pan-and-zoom', 'one-time-code', 'search-suggestions', 'streamed-answer', 'artwork-per-viewer', 'bank-round-trip', 'arrival-estimate', 'masonry-board', 'block-editor', 'code-suggestions', 'remote-play', 'cart-merge', 'delete-account', 'translate-post', 'undo-send', 'price-chart', 'offline-downloads', 'passkey-sign-in', 'resumable-upload', 'streamed-first-screen']) {
    await page.goto(`/studies/${study}/build/`);
    const round = page.getByRole('region', { name: 'In a design round' });
    await expect(round.locator('details'), study).toHaveCount(5);
    await round.locator('summary').first().click();
    await expect(round.locator('details p').first()).toBeVisible();
  }
});

test('the closing instructions jump the car, then tell a silent tunnel apart', async ({ page }) => {
  await page.goto('/studies/moving-car/');
  const scene = page.locator('[data-scene]');
  const skip = scene.getByRole('button', { name: 'Skip 5 seconds' });
  const status = scene.locator('[data-status]');
  await scene.getByLabel('Tunnel').check();
  for (let i = 0; i < 5; i += 1) await skip.click();
  await expect(status).toHaveText('Your car is on the way');
  await scene.getByLabel('Say when it is old').check();
  await expect(status).toHaveText(/^Last seen \d+ s ago$/);
});

test('play moves the car and pause holds the clock', async ({ page }) => {
  await page.goto('/studies/moving-car/');
  const clock = page.locator('[data-clock]');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(clock).not.toHaveText('0:01');
  await page.getByRole('button', { name: 'Pause' }).click();
  const held = await clock.innerText();
  await page.waitForTimeout(700);
  await expect(clock).toHaveText(held);
});

test('the broken tracker passes two checks in the page, and the fix passes all six', async ({ page }) => {
  await page.goto('/studies/moving-car/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('2 of 6 checks pass.');
  await page.getByRole('textbox', { name: 'tracker.js' }).fill(fs.readFileSync('src/_includes/study-code/car-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('6 of 6 checks pass.');
});

test('after a ride ends, a new signal or Play starts over and keeps the ticked boxes', async ({ page }) => {
  await page.goto('/studies/moving-car/');
  const scene = page.locator('[data-scene]');
  const clock = scene.locator('[data-clock]');
  const slide = scene.getByLabel('Slide between readings');
  await slide.check();
  for (let i = 0; i < 12; i += 1) await scene.getByRole('button', { name: 'Skip 5 seconds' }).click();
  await expect(clock).toHaveText('1:00');
  await scene.getByLabel('Tunnel').check();
  await expect(clock).toHaveText('0:01');
  await expect(slide).toBeChecked();
  for (let i = 0; i < 12; i += 1) await scene.getByRole('button', { name: 'Skip 5 seconds' }).click();
  await scene.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(clock).not.toHaveText('1:00');
  await expect(slide).toBeChecked();
  await expect(scene.getByLabel('Tunnel')).toBeChecked();
});

test('a play button changes its name and is not also a pressed toggle', async ({ page }) => {
  for (const study of ['moving-car', 'adaptive-video']) {
    await page.goto(`/studies/${study}/`);
    const scene = page.locator('[data-scene]');
    await scene.getByRole('button', { name: 'Play', exact: true }).click();
    const pause = scene.getByRole('button', { name: 'Pause' });
    await expect(pause, study).toBeVisible();
    await expect(pause, study).not.toHaveAttribute('aria-pressed');
  }
});

test('a swipe lands on a black screen until the next clip is fetched early', async ({ page }) => {
  await page.goto('/studies/short-video/');
  const scene = page.locator('[data-scene]');
  const watch = scene.getByRole('button', { name: 'Watch 2 seconds' });
  const swipe = scene.getByRole('button', { name: 'Swipe up' });
  const state = scene.locator('[data-state]');
  for (let i = 0; i < 3; i += 1) await watch.click();
  await swipe.click();
  await expect(state).toHaveText('Loading');
  await scene.getByLabel('Fetch the next clips early').check();
  await scene.getByLabel('Nearest clip first, a little each').check();
  await scene.getByRole('button', { name: 'Start again' }).click();
  for (let i = 0; i < 3; i += 1) await watch.click();
  await swipe.click();
  await expect(state).not.toHaveText('Loading');
});

test('the shipped preloader passes one check in the page, and the fix passes all six', async ({ page }) => {
  await page.goto('/studies/short-video/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('1 of 6 checks pass.');
  await page.getByRole('textbox', { name: 'feed.js' }).fill(fs.readFileSync('src/_includes/study-code/clip-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('6 of 6 checks pass.');
});

test('a replaced subscription loses the restock until the shop gets the new one', async ({ page }) => {
  await page.goto('/studies/push-notifications/');
  const scene = page.locator('[data-scene]');
  const press = (name: string) => scene.getByRole('button', { name, exact: true }).click();
  await scene.getByLabel('Ask only after a tap').check();
  await press('Tell me when they are back');
  await press('Allow');
  await press('Browser replaces the subscription');
  await press('Boots are back in stock');
  await expect(scene.locator('[data-lost]')).toHaveText('1');
  await scene.getByLabel('Send the subscription on every visit').check();
  await press('Open the shop');
  await press('Boots are back in stock');
  await expect(scene.locator('[data-got]')).toHaveText('1');
});

test('the shipped notifier passes one check in the page, and the fix passes all six', async ({ page }) => {
  await page.goto('/studies/push-notifications/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('1 of 6 checks pass.');
  await page.getByRole('textbox', { name: 'notify.js' }).fill(fs.readFileSync('src/_includes/study-code/push-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('6 of 6 checks pass.');
});

test('the phone in the narrow player keeps its own buttons', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/studies/push-notifications/');
  await page.getByRole('button', { name: 'Play the study' }).click();
  const player = page.getByRole('dialog');
  await expect(player.getByRole('button', { name: 'Allow' })).toBeVisible();
  await expect(player.getByRole('button', { name: 'Block' })).toBeVisible();
});

test('the other pointer is seen to travel when it hops or glides', async ({ page }) => {
  await page.goto('/studies/live-cursors/');
  await page.getByRole('button', { name: 'Play the study' }).click();
  const player = page.getByRole('dialog');
  const ben = player.locator('[data-ben]');
  for (const [box, keyframes] of [['Always send the final position', 'ben-hop'], ['Glide between positions', 'ben-glide']]) {
    await player.getByLabel('Send at most ten a second, skip the rest').check();
    await player.getByLabel(box).check();
    await player.getByRole('button', { name: 'Ben points and says "this one"' }).click();
    const seen = await ben.evaluate((el) => {
      const travel = el.getAnimations()[0] as CSSAnimation | undefined;
      if (!travel) return null;
      travel.pause();
      travel.currentTime = 0;
      const from = el.getBoundingClientRect().x;
      travel.finish();
      return { name: travel.animationName, moved: el.getBoundingClientRect().x - from };
    });
    expect(seen?.name).toBe(keyframes);
    expect(seen?.moved).toBeGreaterThan(20);
  }
});

// A range input sends no change event when the thumb ends where it began.
test('the seek preview closes when a drag ends where it started', async ({ page }) => {
  await page.goto('/studies/seek-preview/');
  await page.locator('[data-study][data-ready]').waitFor({ state: 'attached' });
  const scene = page.locator('[data-study-home] [data-scene]');
  const bar = scene.getByRole('slider', { name: 'Place in the video' });
  await bar.scrollIntoViewIfNeeded();
  const box = (await bar.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, y, { steps: 5 });
  await expect(scene.locator('[data-preview]')).toBeVisible();
  await page.mouse.move(box.x + 2, y, { steps: 5 });
  await page.mouse.up();
  await expect(scene.locator('[data-preview]')).toBeHidden();
  await expect(scene.locator('[data-at]')).toHaveText('Not touching');
  await bar.press('ArrowRight');
  await expect(scene.locator('[data-say]')).toHaveText('The video moves to 0:10');
});

test('the broken preview passes no check in the page, and the fix passes all six', async ({ page }) => {
  await page.goto('/studies/seek-preview/build/');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('0 of 6 checks pass.');
  await page.getByRole('textbox', { name: 'seek.js' }).fill(fs.readFileSync('src/_includes/study-code/seek-fixed.js', 'utf8'));
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('6 of 6 checks pass.');
});

test('the review exercise scores a review, then shows what each version tells people', async ({ page }) => {
  await page.goto('/studies/review-card/');
  const review = page.locator('[data-review][data-ready]');
  await expect(review.locator('[data-result]')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'What an automated check saw' })).toBeHidden();
  await review.getByRole('button', { name: /signup__close/ }).click();
  await review.getByRole('button', { name: /signup__invite:disabled/ }).click();
  await review.getByRole('button', { name: 'Compare with our review' }).click();
  await expect(review.locator('[data-status]')).toHaveText('You caught 1 of 4 real problems, and questioned 1 other line.');
  await expect(review.locator('[data-told] li:not(.is-ok)')).toHaveCount(4);
  await expect(review.locator('.signup__go')).toHaveCSS('background-color', 'rgb(11, 87, 208)');
  await review.locator('.signup__email').focus();
  await expect(review.locator('.signup__email')).toHaveCSS('outline-color', 'rgb(0, 0, 0)');
  await expect(review.getByRole('button', { name: /signup__close/ })).toBeDisabled();
  await review.getByRole('button', { name: 'With the fixes' }).click();
  await expect(review.locator('[data-told] li.is-ok')).toHaveCount(6);
  await expect(review.locator('[data-preview]').getByRole('button', { name: 'Close' })).toBeVisible();
  await review.locator('[data-preview]').getByRole('button', { name: 'Start free trial' }).click();
  await expect(page).toHaveURL(/\/studies\/review-card\/$/);
  await review.getByRole('button', { name: 'Start again' }).click();
  await expect(review.locator('[data-result]')).toBeHidden();
});

for (const width of [280, 375, 1440, 2560]) test(`the review exercise fits at ${width}, at 200% text too`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/studies/review-card/');
  await page.locator('[data-review][data-ready]').getByRole('button', { name: 'Compare with our review' }).click();
  for (const size of ['100%', '200%']) {
    await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('the review exercise reads without JavaScript', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  await page.goto('/studies/review-card/');
  await expect(page.locator('[data-line="close"] [data-after]')).toContainText('announced only as a button');
  await expect(page.getByRole('button', { name: 'Compare with our review' })).toBeHidden();
  await page.close();
});

test('the stories study announces each story lost while away', async ({ page }) => {
  await page.goto('/studies/stories/');
  const scene = page.locator('[data-study-home] [data-scene]');
  await scene.getByRole('button', { name: 'Look at another tab' }).click();
  const said = scene.locator('[data-say]');
  for (const title of ['Cat food', 'How much', 'The window', 'Bike for sale']) await expect(said).toContainText(title);
});

test('large text never pushes the payment screen out of reach', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 800 });
  await page.goto('/studies/pending-payment/');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const scene = page.locator('[data-study-home] [data-scene]');
  await scene.locator('[data-act]').first().click();
  expect(await scene.locator('.pay').evaluate((box) => box.firstElementChild!.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop)).toBeGreaterThanOrEqual(0);
});

test('the pinned question stays readable with large text on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 800 });
  await page.goto('/studies/live-comments/');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const scene = page.locator('[data-study-home] [data-scene]');
  await scene.getByLabel('Keep her question in view').check();
  await scene.getByRole('button', { name: 'Sana asks a question' }).click();
  expect(await scene.locator('.live__pin span').first().evaluate((line) => line.getBoundingClientRect().width / line.parentElement!.getBoundingClientRect().width)).toBeGreaterThan(0.6);
});

test('no study cuts off the top of a scrolling box at large text', async ({ page }) => {
  test.setTimeout(180_000);
  const slugs = fs.readdirSync('src/studies').filter((d) => fs.existsSync(`src/studies/${d}/index.njk`));
  await page.setViewportSize({ width: 280, height: 800 });
  const cut: string[] = [];
  for (const slug of slugs) {
    await page.goto(`/studies/${slug}/`);
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    const look = async () => cut.push(...await page.locator('[data-study-home] [data-scene]').evaluate((scene, name) => [...scene.querySelectorAll('*')].flatMap((box) => {
      if (!/auto|scroll|hidden|clip/.test(getComputedStyle(box).overflowY) || box.clientHeight < 8) return [];
      const first = [...box.children].find((c) => c.getBoundingClientRect().height > 0 && !['absolute', 'fixed'].includes(getComputedStyle(c).position));
      if (!first) return [];
      const above = box.getBoundingClientRect().top + box.clientTop - (first.getBoundingClientRect().top + box.scrollTop);
      return above > 1 ? [`${name} .${box.classList[0]} ${Math.round(above)}px`] : [];
    }), slug));
    await look();
    const buttons = page.locator('[data-study-home] [data-scene] [data-act]:not([data-act="restart"])');
    for (let i = 0; i < await buttons.count(); i++) {
      const button = buttons.nth(i);
      if (!await button.isVisible() || !await button.isEnabled()) continue;
      await button.click({ timeout: 2000 }).catch(() => {});
      await look();
    }
  }
  expect([...new Set(cut)]).toEqual([]);
});

test('closing the player keeps the picture board where the story left it', async ({ page }) => {
  await page.goto('/studies/masonry-board/');
  await page.getByRole('button', { name: /play/i }).first().click();
  const player = page.getByRole('dialog');
  for (let i = 0; i < 8; i++) await player.getByRole('button', { name: 'Next' }).click();
  await player.getByRole('button', { name: 'Close the study' }).click();
  expect(await page.locator('[data-board]').evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});
