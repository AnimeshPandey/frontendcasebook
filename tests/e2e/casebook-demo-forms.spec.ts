import { test, expect, type Page } from '@playwright/test';

// Demos whose point is what a click or a key does, so loading them proves nothing.
async function openDemo(page: Page, slug: string, state: 'broken' | 'fixed') {
  await page.goto(`/${slug}/`);
  const toggle = page.locator(`.case-demo__btn[data-demo-state="${state}"]`);
  await toggle.scrollIntoViewIfNeeded();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  return page.locator('.case-demo__viewport');
}

test('a button with no type sends the form on Enter, type="button" does not', async ({ page }) => {
  for (const [state, sender] of [['broken', 'Show password'], ['fixed', 'Sign in']] as const) {
    const demo = await openDemo(page, 'button-submits-the-form', state);
    await demo.getByLabel('Password').press('Enter');
    await expect(demo.getByRole('status')).toContainText(`by "${sender}"`);
  }
  const demo = await openDemo(page, 'button-submits-the-form', 'fixed');
  await demo.getByRole('button', { name: 'Show password' }).click();
  await expect(demo.getByRole('status')).toContainText('Nothing was sent');
  await demo.getByRole('button', { name: 'Sign in' }).click();
  await expect(demo.getByRole('status')).toContainText('by "Sign in"');
});

test('the dialog closes from its Close button, and lets the page scroll again', async ({ page }) => {
  for (const state of ['broken', 'fixed'] as const) {
    const demo = await openDemo(page, 'modal-scrolls-page-behind', state);
    await demo.getByRole('button', { name: 'Open the dialog' }).click();
    const dialog = demo.locator('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('overflow-y', state === 'fixed' ? 'hidden' : 'visible');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'visible');
  }
});

test('shortening a name reports a cut only when a character was cut', async ({ page }) => {
  for (const [state, name, cut] of [
    ['broken', 'Al👨‍👩‍👧', true], ['broken', '😀ab', false], ['broken', 'e\u0301ab', false], ['broken', '', false], ['fixed', 'Al👨‍👩‍👧', false],
  ] as const) {
    const demo = await openDemo(page, 'emoji-counts-as-eight', state);
    await demo.getByLabel('Display name').fill(name);
    await demo.getByRole('button', { name: 'Keep the first 3' }).click();
    const out = demo.getByRole('status');
    await expect(out).toContainText('Counted');
    await expect(out.getByText('A character was cut apart.')).toHaveCount(cut ? 1 : 0);
  }
});

test('a long task names no script, a long animation frame names both listeners', async ({ page, browserName }) => {
  const broken = await openDemo(page, 'long-task-names-no-script', 'broken');
  await broken.getByRole('button', { name: 'Add to basket' }).click();
  if (browserName !== 'chromium') {
    await expect(broken.getByRole('status')).toContainText('has no longtask entries');
    return;
  }
  await expect(broken.getByRole('status')).toContainText('No script. No function.');
  const fixed = await openDemo(page, 'long-task-names-no-script', 'fixed');
  await fixed.getByRole('button', { name: 'Add to basket' }).click();
  await expect(fixed.getByRole('status')).toContainText('sendAnalytics:');
  await expect(fixed.getByRole('status')).toContainText('repaintBasket:');
});

test('a countdown that counts ticks falls behind after a minute away', async ({ page }) => {
  const broken = await openDemo(page, 'countdown-slows-in-a-hidden-tab', 'broken');
  await broken.getByRole('button', { name: 'Away 1 min' }).click();
  await expect(broken.getByRole('status')).toContainText('They agree.');
  await broken.getByRole('button', { name: 'Away 9 min' }).click();
  await expect(broken.getByRole('status')).toContainText('The page shows 8:52. The server has 1:00 left.');
  const fixed = await openDemo(page, 'countdown-slows-in-a-hidden-tab', 'fixed');
  await fixed.getByRole('button', { name: 'Away 9 min' }).click();
  await expect(fixed.getByRole('status')).toContainText('The page shows 1:00. The server has 1:00 left.');
});

test('a logged object shows the later value, a logged copy does not', async ({ page }) => {
  for (const [state, total] of [['broken', '90'], ['fixed', '100']] as const) {
    const demo = await openDemo(page, 'console-shows-a-later-value', state);
    await demo.getByRole('button', { name: 'Open the logged line' }).click();
    await expect(demo.getByRole('status')).toContainText(`"total":${total}`);
  }
});

test('a tab opened after a slow wait is blocked, one opened first is not', async ({ page }) => {
  for (const [state, answer] of [['broken', 'Blocked.'], ['fixed', 'The receipt opens.']] as const) {
    const demo = await openDemo(page, 'new-tab-blocked-after-await', state);
    await demo.getByRole('button', { name: 'Server takes 8 seconds' }).click();
    await expect(demo.getByRole('status')).toContainText(answer);
  }
});

test('the printed invoice keeps the menu out and repeats its headings', async ({ page }) => {
  for (const [state, menus, headings] of [['broken', 1, 1], ['fixed', 0, 2]] as const) {
    const demo = await openDemo(page, 'invoice-prints-with-the-menu', state);
    await expect(demo.getByText('Home · Orders · Account')).toHaveCount(menus);
    await expect(demo.getByText('Item · Price')).toHaveCount(headings);
  }
});

test('filled placeholder fields have no visible names, labelled fields do', async ({ page }) => {
  for (const [state, labels] of [['broken', 0], ['fixed', 3]] as const) {
    const demo = await openDemo(page, 'placeholder-was-the-only-label', state);
    await demo.getByRole('button', { name: 'Fill in my answers' }).click();
    await expect(demo.locator('label')).toHaveCount(labels);
    await expect(demo.locator('input').first()).not.toHaveValue('');
  }
});

test('the wheel changes a focused number field and leaves a text field alone', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium steps a number field with the wheel here');
  for (const [state, value] of [['broken', '47999'], ['fixed', '48000']] as const) {
    const demo = await openDemo(page, 'amount-changes-when-scrolling', state);
    const field = demo.getByLabel('Yearly budget in rupees');
    await field.focus();
    await field.hover();
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(200);
    await expect(field).toHaveValue(value);
  }
});

test('the capital keeps its dot only when the text is marked as Turkish', async ({ page }) => {
  for (const [state, shown] of [['broken', 'ISTANBUL'], ['fixed', 'İSTANBUL']] as const) {
    const demo = await openDemo(page, 'capital-i-lost-its-dot', state);
    await expect(demo.getByRole('status')).toContainText(`The heading reads ${shown}.`);
  }
});

test('a count on the left of && leaves a 0 in the empty cart', async ({ page }) => {
  for (const [state, left] of [['broken', '0'], ['fixed', '']] as const) {
    const demo = await openDemo(page, 'empty-cart-shows-a-zero', state);
    const remove = demo.getByRole('button', { name: 'Remove one' });
    await remove.click();
    await remove.click();
    await expect(demo.locator('[data-cart]')).toHaveText(left);
  }
});


test('tax lines rounded for the screen disagree with a total of raw floats', async ({ page }) => {
  for (const [state, text] of [['broken', 'The total says ₹5.54.'], ['fixed', 'Same as the total.']] as const) {
    const demo = await openDemo(page, 'tax-column-does-not-add-up', state);
    await demo.getByRole('button', { name: 'Make the bill' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
  }
});

test('a default sort files accented and lower case names after Z', async ({ page }) => {
  for (const [state, text] of [['broken', 'First is Bina, last is Émile.'], ['fixed', 'First is Álvaro, last is Zoya.']] as const) {
    const demo = await openDemo(page, 'names-with-accents-sort-last', state);
    await demo.getByRole('button', { name: 'Sort customers' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
  }
});

test('a tall article never reaches a half threshold but does cross a line', async ({ page }) => {
  for (const [state, text] of [['broken', 'Never counted.'], ['fixed', 'Counted as read.']] as const) {
    const demo = await openDemo(page, 'long-article-never-counted-as-read', state);
    await demo.getByRole('button', { name: 'Read to the end' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
  }
});


test('Enter during composition does not send the message once it is checked', async ({ page }) => {
  for (const [state, text] of [['broken', 'Sent too early.'], ['fixed', 'Nothing sent.']] as const) {
    const demo = await openDemo(page, 'enter-sends-while-composing', state);
    await demo.getByRole('button', { name: 'Enter to choose the word' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
    await demo.getByRole('button', { name: 'Enter to send' }).click();
    await expect(demo.getByRole('status')).toContainText('Sent.');
  }
});

test('a page restored from memory keeps its disabled button unless it is reset', async ({ page }) => {
  for (const [state, text] of [['broken', 'still says Sending'], ['fixed', 'works again']] as const) {
    const demo = await openDemo(page, 'back-button-shows-sending', state);
    await demo.getByRole('button', { name: 'Pay now' }).click();
    await demo.getByRole('button', { name: 'Go to bank, then press Back' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
  }
});


test('icon only links have no name until they are labelled', async ({ page }) => {
  for (const [state, text] of [['broken', '2 links have no name.'], ['fixed', 'Cart, 2 items · Your account · Help']] as const) {
    const demo = await openDemo(page, 'icon-link-with-no-name', state);
    await demo.getByRole('button', { name: 'List the links' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
  }
});

test('French text says which language it is marked as', async ({ page }) => {
  for (const [state, text] of [['broken', 'Marked as en.'], ['fixed', 'Marked as fr.']] as const) {
    const demo = await openDemo(page, 'french-read-as-english', state);
    await demo.getByRole('button', { name: 'What language is this marked as?' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
  }
});

test('a canvas chart holds enough pixels only when scaled', async ({ page }) => {
  for (const [state, text] of [['broken', '200 by 80 pixels'], ['fixed', '400 by 160 pixels']] as const) {
    const demo = await openDemo(page, 'chart-soft-on-sharp-screens', state);
    await demo.getByRole('button', { name: 'Count the pixels' }).click();
    await expect(demo.getByRole('status')).toContainText(text);
  }
});

test('asked-before-saying-why: a block on load cannot be taken back by the button', async ({ page }) => {
  const broken = await openDemo(page, 'asked-before-saying-why', 'broken');
  await broken.locator('[data-block]').click();
  await broken.locator('[data-notify]').click();
  await expect(broken.locator('[data-out]')).toContainText('cannot ask again');

  const fixed = await openDemo(page, 'asked-before-saying-why', 'fixed');
  await expect(fixed.locator('[data-allow]')).toHaveCount(0);
  await fixed.locator('[data-notify]').click();
  await fixed.locator('[data-later]').click();
  await expect(fixed.locator('[data-out]')).toContainText('Nothing was asked');
  await fixed.locator('[data-notify]').click();
  await fixed.locator('[data-continue]').click();
  await fixed.locator('[data-allow]').click();
  await expect(fixed.locator('[data-out]')).toContainText('Notifications are on');
});

test('install-button-that-never-came: Safari gets words where there is no event', async ({ page }) => {
  const broken = await openDemo(page, 'install-button-that-never-came', 'broken');
  await broken.locator('[data-browser="safari"]').click();
  await expect(broken.locator('[data-install]')).toHaveCount(0);
  await expect(broken.locator('[data-view]')).toContainText('nothing says why');

  const fixed = await openDemo(page, 'install-button-that-never-came', 'fixed');
  await fixed.locator('[data-browser="safari"]').click();
  await expect(fixed.locator('[data-view]')).toContainText('Share menu');
  await fixed.locator('[data-browser="chrome"]').click();
  await expect(fixed.locator('[data-install]')).toHaveCount(1);
});

test('grey-hint-nobody-could-read: the pale token fails 4.5 to 1', async ({ page }) => {
  const broken = await openDemo(page, 'grey-hint-nobody-could-read', 'broken');
  await broken.locator('[data-measure]').click();
  await expect(broken.locator('[data-out]')).toContainText('2.64 to 1. Below');

  const fixed = await openDemo(page, 'grey-hint-nobody-could-read', 'fixed');
  await fixed.locator('[data-measure]').click();
  await expect(fixed.locator('[data-out]')).toContainText('6.05 to 1. Passes');
});

test('click-misses-after-zoom: the hit test has to invert the view', async ({ page }) => {
  const broken = await openDemo(page, 'click-misses-after-zoom', 'broken');
  await broken.locator('[data-blue]').click();
  await expect(broken.locator('[data-out]')).toContainText('Blue');
  await broken.locator('[data-zoom]').click();
  await broken.locator('[data-blue]').click();
  await expect(broken.locator('[data-out]')).toContainText('Green');

  const fixed = await openDemo(page, 'click-misses-after-zoom', 'fixed');
  await fixed.locator('[data-zoom]').click();
  await fixed.locator('[data-blue]').click();
  await expect(fixed.locator('[data-out]')).toContainText('Blue');
});

test('comments-load-and-the-line-jumps: a row keeps the place, a pixel does not', async ({ page }) => {
  const broken = await openDemo(page, 'comments-load-and-the-line-jumps', 'broken');
  await broken.locator('[data-load]').click();
  await expect(broken.locator('[data-out]')).toContainText('jumped');

  const fixed = await openDemo(page, 'comments-load-and-the-line-jumps', 'fixed');
  await fixed.locator('[data-load]').click();
  await expect(fixed.locator('[data-out]')).toContainText('Top line was 20, now 20');
});

test('the-cache-that-slowed-the-start: only the screen should be read', async ({ page }) => {
  const broken = await openDemo(page, 'the-cache-that-slowed-the-start', 'broken');
  await broken.locator('[data-size="60000"]').click();
  await expect(broken.locator('[data-out]')).toContainText('60,000');

  const fixed = await openDemo(page, 'the-cache-that-slowed-the-start', 'fixed');
  await fixed.locator('[data-size="60000"]').click();
  await expect(fixed.locator('[data-out]')).toContainText('first screen: 20.');
});

test('the-file-that-would-not-drop: drop needs a cancelled dragover', async ({ page }) => {
  const broken = await openDemo(page, 'the-file-that-would-not-drop', 'broken');
  await broken.locator('[data-card]').dragTo(broken.locator('[data-zone]'));
  await expect(broken.locator('[data-out]')).toContainText('never ran');
  await broken.locator('[data-release]').click();
  await expect(broken.locator('[data-out]')).toContainText('never ran');

  const fixed = await openDemo(page, 'the-file-that-would-not-drop', 'fixed');
  await fixed.locator('[data-card]').dragTo(fixed.locator('[data-zone]'));
  await expect(fixed.locator('[data-out]')).toContainText('drop handler ran');
});

test('the-list-you-could-only-drag: buttons move a row without dragging', async ({ page }) => {
  const broken = await openDemo(page, 'the-list-you-could-only-drag', 'broken');
  await expect(broken.locator('[data-up]')).toHaveCount(0);

  const fixed = await openDemo(page, 'the-list-you-could-only-drag', 'fixed');
  const up = fixed.getByRole('button', { name: 'Move Drift up' });
  await up.click();
  await expect(up).toBeFocused();
  await up.click();
  await expect(fixed.locator('[data-out]')).toContainText('Drift is now 1 of 3.');
  await expect(fixed.locator('li').first()).toContainText('Drift');
});

test('the-line-that-fell-off-the-card: a fixed height clips spaced text', async ({ page }) => {
  const broken = await openDemo(page, 'the-line-that-fell-off-the-card', 'broken');
  await broken.locator('[data-space]').click();
  await expect(broken.locator('[data-out]')).toContainText('cut off');

  const fixed = await openDemo(page, 'the-line-that-fell-off-the-card', 'fixed');
  await fixed.locator('[data-space]').click();
  await expect(fixed.locator('[data-out]')).toContainText('All of the text shows');
});

test('the-error-reply-saved-as-data: a 404 body must not be saved', async ({ page }) => {
  const broken = await openDemo(page, 'the-error-reply-saved-as-data', 'broken');
  await broken.getByRole('button', { name: 'A deleted customer' }).click();
  await expect(broken.locator('[data-out]')).toContainText('Saved to the order: undefined');

  const fixed = await openDemo(page, 'the-error-reply-saved-as-data', 'fixed');
  await fixed.getByRole('button', { name: 'A deleted customer' }).click();
  await expect(fixed.locator('[data-out]')).toContainText('Nothing saved. The server answered 404.');
});

test('the-year-that-was-valid-every-other-time: the second check must agree', async ({ page }) => {
  for (const [state, second] of [['broken', 'Check 2: not valid'], ['fixed', 'Check 2: valid']] as const) {
    const demo = await openDemo(page, 'the-year-that-was-valid-every-other-time', state);
    await demo.getByRole('button', { name: 'Check' }).click();
    await expect(demo.locator('[data-out]')).toContainText('Check 1: valid');
    await demo.getByRole('button', { name: 'Check' }).click();
    await expect(demo.locator('[data-out]')).toContainText(second);
  }
});

test('the-refund-that-went-to-the-next-order: only a string id survives', async ({ page }) => {
  const broken = await openDemo(page, 'the-refund-that-went-to-the-next-order', 'broken');
  await broken.getByRole('button', { name: 'Refund this order' }).click();
  await expect(broken.locator('[data-out]')).toContainText('/orders/9007199254740992/refund');

  const fixed = await openDemo(page, 'the-refund-that-went-to-the-next-order', 'fixed');
  await fixed.getByRole('button', { name: 'Refund this order' }).click();
  await expect(fixed.locator('[data-out]')).toContainText('/orders/9007199254740993/refund');
});

test('the-hint-that-jumped-into-place: only the late measure shows 0px first', async ({ page }) => {
  const broken = await openDemo(page, 'the-hint-that-jumped-into-place', 'broken');
  await broken.getByRole('button', { name: 'Load the report' }).click();
  await expect(broken.locator('[data-out]')).toContainText('Painted at 0px, then moved to');

  const fixed = await openDemo(page, 'the-hint-that-jumped-into-place', 'fixed');
  await fixed.getByRole('button', { name: 'Load the report' }).click();
  await expect(fixed.locator('[data-out]')).toContainText('Placed before the first paint');
});

test('the-name-that-stayed-taken: a fixed name must go through', async ({ page }) => {
  for (const [state, after] of [['broken', 'Not sent. The form still says'], ['fixed', 'Created tariq.']] as const) {
    const demo = await openDemo(page, 'the-name-that-stayed-taken', state);
    await demo.getByRole('button', { name: 'Create' }).click();
    await expect(demo.locator('[data-out]')).toContainText('That name is taken.');
    await demo.getByLabel('Pick a user name').fill('tariq');
    await demo.getByRole('button', { name: 'Create' }).click();
    await expect(demo.locator('[data-out]')).toContainText(after);
  }
});

test('the-draft-lost-on-a-tab-switch: hidden keeps the text, removed loses it', async ({ page }) => {
  for (const [state, kept] of [['broken', ''], ['fixed', 'Order 41']] as const) {
    const demo = await openDemo(page, 'the-draft-lost-on-a-tab-switch', state);
    await demo.getByLabel('Your reply').fill('Order 41');
    await demo.getByRole('button', { name: 'Guidelines' }).click();
    await demo.getByRole('button', { name: 'Write' }).click();
    await expect(demo.getByLabel('Your reply')).toHaveValue(kept);
  }
});

test('the-floor-plan-in-a-circle: the scope must stop at the post', async ({ page }) => {
  for (const [state, radius] of [['broken', '50%'], ['fixed', '0px']] as const) {
    const demo = await openDemo(page, 'the-floor-plan-in-a-circle', state);
    await expect(demo.locator('[data-out]')).toContainText(`border-radius ${radius}`);
  }
});

test('the-menu-that-reordered-itself: only the array keeps the order', async ({ page }) => {
  for (const [state, order] of [['broken', 'Salad, Soup, Tea'], ['fixed', 'Soup, Salad, Tea']] as const) {
    const demo = await openDemo(page, 'the-menu-that-reordered-itself', state);
    await demo.getByRole('button', { name: 'Show the menu' }).click();
    await expect(demo.locator('[data-out]')).toContainText(order);
  }
});

test('the-customer-name-that-calculated: the name must arrive as text', async ({ page }) => {
  for (const [state, kind] of [['broken', 'as formula'], ['fixed', 'as text']] as const) {
    const demo = await openDemo(page, 'the-customer-name-that-calculated', state);
    await demo.getByRole('button', { name: 'Export refunds' }).click();
    await expect(demo.locator('[data-out]')).toContainText(kind);
    await expect(demo.locator('[data-out]')).toContainText('-40 as number');
  }
});

test('the-release-that-waited-for-an-old-tab: only the closing tab lets the upgrade through', async ({ page }) => {
  for (const [state, words] of [['broken', 'was blocked'], ['fixed', 'opened at once']] as const) {
    const demo = await openDemo(page, 'the-release-that-waited-for-an-old-tab', state);
    await demo.getByRole('button', { name: 'Open the new version' }).click();
    await expect(demo.locator('[data-out]')).toContainText(words);
  }
});

test('the-page-view-nobody-had-seen: only the waiting counter stays at zero before a click', async ({ page }) => {
  for (const [state, before] of [['broken', '1'], ['fixed', '0']] as const) {
    const demo = await openDemo(page, 'the-page-view-nobody-had-seen', state);
    await demo.getByRole('button', { name: 'Point at the link' }).click();
    await expect(demo.locator('[data-out] strong')).toHaveText(before);
    await demo.getByRole('button', { name: 'Click the link' }).click();
    await expect(demo.locator('[data-out] strong')).toHaveText('1');
  }
});

test('the-delete-button-only-admins-could-see: only the checked function refuses a reader', async ({ page }) => {
  for (const [state, status] of [['broken', '200'], ['fixed', '403']] as const) {
    const demo = await openDemo(page, 'the-delete-button-only-admins-could-see', state);
    await demo.getByRole('button', { name: 'Call deletePost(7) yourself' }).click();
    await expect(demo.locator('[data-out] strong')).toHaveText(status);
  }
});

test('the-module-that-would-not-stream: the content type decides whether it compiles', async ({ page }) => {
  for (const [state, result] of [['broken', 'TypeError'], ['fixed', '5']] as const) {
    const demo = await openDemo(page, 'the-module-that-would-not-stream', state);
    await demo.getByRole('button', { name: 'Load the module' }).click();
    await expect(demo.locator('[data-out] strong')).toHaveText(result);
  }
});

test('the-menu-that-opened-off-the-edge: only the flipping menu stays inside', async ({ page }) => {
  for (const [state, words] of [['broken', /^(cut off|covering its button)$/], ['fixed', /^fully visible$/]] as const) {
    const demo = await openDemo(page, 'the-menu-that-opened-off-the-edge', state);
    await expect(demo.locator('[data-out] strong')).toHaveText(words);
  }
});

test('the-warning-button-nobody-could-read: only the oklch set reaches 4.5', async ({ page }) => {
  for (const [state, passes] of [['broken', false], ['fixed', true]] as const) {
    const demo = await openDemo(page, 'the-warning-button-nobody-could-read', state);
    const lowest = Number(await demo.locator('[role="status"] strong').innerText());
    expect(lowest >= 4.5).toBe(passes);
  }
});

test('the-rating-the-form-never-sent: only the form associated element is sent', async ({ page }) => {
  for (const [state, data] of [['broken', 'order=81'], ['fixed', 'rating=3&order=81']] as const) {
    const demo = await openDemo(page, 'the-rating-the-form-never-sent', state);
    await demo.getByRole('button', { name: '3', exact: true }).click();
    await demo.getByRole('button', { name: 'Send' }).click();
    await expect(demo.locator('[data-out] strong')).toHaveText(data);
  }
});

test('the-chart-that-downloaded-black: only the painted export is white', async ({ page }) => {
  for (const [state, colour] of [['broken', 'black'], ['fixed', 'white']] as const) {
    const demo = await openDemo(page, 'the-chart-that-downloaded-black', state);
    await expect(demo.locator('[role="status"] strong')).toHaveText(colour);
  }
});

test('the-names-the-spreadsheet-garbled: the mark keeps the names readable', async ({ page }) => {
  for (const [state, word] of [['broken', 'garbled'], ['fixed', 'readable']] as const) {
    const demo = await openDemo(page, 'the-names-the-spreadsheet-garbled', state);
    await expect(demo.locator('[role="status"] strong')).toHaveText(word);
  }
});

test('the-card-that-added-a-column: only the span of declared columns keeps one column', async ({ page }) => {
  for (const [state, columns] of [['broken', '2'], ['fixed', '1']] as const) {
    const demo = await openDemo(page, 'the-card-that-added-a-column', state);
    await expect(demo.locator('[data-out] strong')).toHaveText(columns);
  }
});

test('the-video-that-kept-playing: only the fixed version pauses the clip when its panel is hidden', async ({ page }) => {
  for (const [state, word] of [['broken', 'playing'], ['fixed', 'paused']] as const) {
    const demo = await openDemo(page, 'the-video-that-kept-playing', state);
    await demo.getByRole('button', { name: 'Play lesson' }).click();
    await expect(demo.locator('[data-state]')).toHaveText('playing');
    await demo.getByRole('button', { name: 'Open notes' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(word);
  }
});

test('the-default-that-null-skipped: a destructuring default lets null through, ?? does not', async ({ page }) => {
  for (const [state, text] of [['broken', 'No orders found'], ['fixed', 'Showing 3 of 5 orders']] as const) {
    const demo = await openDemo(page, 'the-default-that-null-skipped', state);
    await expect(demo.locator('[data-state]')).toHaveText(text);
  }
});

test('the-method-a-copy-left-behind: only the new instance keeps total()', async ({ page }) => {
  for (const [state, total] of [['broken', 'unknown'], ['fixed', '42']] as const) {
    const demo = await openDemo(page, 'the-method-a-copy-left-behind', state);
    await demo.getByRole('button', { name: 'Add gift note' }).click();
    await expect(demo.locator('[data-note]')).toHaveText('Happy birthday');
    await expect(demo.locator('[data-total]')).toHaveText(total);
  }
});

test('the-filters-that-saved-as-nothing: only the saved array survives a reload', async ({ page }) => {
  for (const [state, text] of [['broken', 'TypeError: has is not a function'], ['fixed', 'Restored: Remote, Full time']] as const) {
    const demo = await openDemo(page, 'the-filters-that-saved-as-nothing', state);
    await demo.getByRole('button', { name: 'Reload the page' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(text);
  }
});

test('the-filter-that-kept-everything: only awaiting first hides the refused file', async ({ page }) => {
  for (const [state, text] of [['broken', '3 of 3 files listed'], ['fixed', '2 of 3 files listed']] as const) {
    const demo = await openDemo(page, 'the-filter-that-kept-everything', state);
    await demo.getByRole('button', { name: 'List my files' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(text);
  }
});

test('three-tens-that-did-not-make-thirty: map(parseInt) reads the index as the base', async ({ page }) => {
  for (const [state, read, total] of [['broken', '10, NaN, 2', 'Order total: NaN items'], ['fixed', '10, 10, 10', 'Order total: 30 items']] as const) {
    const demo = await openDemo(page, 'three-tens-that-did-not-make-thirty', state);
    await expect(demo.locator('[data-read]')).toHaveText(read);
    await expect(demo.locator('[data-state]')).toHaveText(total);
  }
});

test('the-date-that-arrived-as-text: only the converted value has date methods', async ({ page }) => {
  for (const [state, text] of [['broken', 'TypeError: getUTCFullYear is not a function'], ['fixed', 'Ordered in 2026']] as const) {
    const demo = await openDemo(page, 'the-date-that-arrived-as-text', state);
    await demo.getByRole('button', { name: 'Show the order year' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(text);
  }
});

test('the-first-words-that-vanished: only the version that starts empty loses the typed words', async ({ page }) => {
  for (const [state, value] of [['broken', ''], ['fixed', 'Hi Sam, can we move']] as const) {
    const demo = await openDemo(page, 'the-first-words-that-vanished', state);
    await demo.getByRole('button', { name: '1. The app starts' }).click();
    await demo.getByRole('button', { name: '2. The form draws again' }).click();
    await expect(demo.locator('textarea')).toHaveValue(value);
  }
});

test('the-preloads-nobody-pointed-at: scrolling preloads rows only when entering triggers it', async ({ page }) => {
  for (const [state, count] of [['broken', 9], ['fixed', 1]] as const) {
    const demo = await openDemo(page, 'the-preloads-nobody-pointed-at', state);
    await demo.getByRole('button', { name: 'Scroll 8 rows' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(`Reports preloaded: ${count}`);
  }
});

test('the-desk-map-with-no-desks: only the version with buttons inside can be booked by keyboard', async ({ page }) => {
  let demo = await openDemo(page, 'the-desk-map-with-no-desks', 'broken');
  await demo.getByRole('button', { name: 'Tab into the drawing' }).click();
  await expect(demo.locator('[data-state]')).toContainText('nothing to focus');
  demo = await openDemo(page, 'the-desk-map-with-no-desks', 'fixed');
  await demo.getByRole('button', { name: 'Tab into the drawing' }).click();
  await page.keyboard.press('Enter');
  await expect(demo.locator('[data-state]')).toHaveText('Desk 1 booked.');
});

test('the-photo-that-opened-instead-of-saving: only the blob link saves', async ({ page }) => {
  for (const [state, text] of [['broken', 'would open the photo'], ['fixed', 'would save as team.png']] as const) {
    const demo = await openDemo(page, 'the-photo-that-opened-instead-of-saving', state);
    await demo.getByRole('button', { name: 'Click the link' }).click();
    await expect(demo.locator('[data-state]')).toContainText(text);
  }
});

test('the-export-that-one-logo-broke: the plain logo taints the export', async ({ page }) => {
  for (const [state, text] of [['broken', 'SecurityError'], ['fixed', 'would work']] as const) {
    const demo = await openDemo(page, 'the-export-that-one-logo-broke', state);
    await demo.getByRole('button', { name: 'Draw the logo' }).click();
    await demo.getByRole('button', { name: 'Export the badge' }).click();
    await expect(demo.locator('[data-state]')).toContainText(text);
  }
});

test('the-reply-box-that-never-shrank: only the reset box shrinks', async ({ page }) => {
  for (const [state, kept] of [['broken', true], ['fixed', false]] as const) {
    const demo = await openDemo(page, 'the-reply-box-that-never-shrank', state);
    const box = demo.locator('textarea');
    const before = (await box.boundingBox())!.height;
    await demo.getByRole('button', { name: 'Paste a long reply' }).click();
    const tall = (await box.boundingBox())!.height;
    expect(tall).toBeGreaterThan(before + 40);
    await demo.getByRole('button', { name: 'Delete most of it' }).click();
    const after = (await box.boundingBox())!.height;
    if (kept) expect(after).toBeCloseTo(tall, 0);
    else expect(after).toBeLessThan(before + 8);
  }
});

test('the-banner-hidden-could-not-hide: the guarded banner leaves', async ({ page }) => {
  for (const [state, shown] of [['broken', true], ['fixed', false]] as const) {
    const demo = await openDemo(page, 'the-banner-hidden-could-not-hide', state);
    await demo.getByRole('button', { name: 'Dismiss' }).click();
    await expect(demo.locator('[data-banner]')).toBeVisible({ visible: shown });
  }
});

test('the-close-button-that-deleted-the-file: only the cleared dialog keeps the budget', async ({ page }) => {
  for (const [state, text] of [['broken', 'deleted, although you closed'], ['fixed', 'budget.csv was kept']] as const) {
    const demo = await openDemo(page, 'the-close-button-that-deleted-the-file', state);
    await demo.getByRole('button', { name: 'Delete draft.txt' }).click();
    await demo.getByRole('button', { name: 'Yes, delete it' }).click();
    await expect(demo.locator('[data-state]')).toHaveText('draft.txt was deleted.');
    await demo.getByRole('button', { name: 'Delete budget.csv' }).click();
    await demo.getByRole('button', { name: 'Close without deleting' }).click();
    await expect(demo.locator('[data-state]')).toContainText(text);
  }
});

test('the-ticked-folder-that-opened-unticked: only inherited rows arrive ticked', async ({ page }) => {
  for (const [state, shared] of [['broken', '0 of 3'], ['fixed', '3 of 3']] as const) {
    const demo = await openDemo(page, 'the-ticked-folder-that-opened-unticked', state);
    await demo.getByRole('checkbox', { name: 'Folder trip' }).check();
    await demo.getByRole('button', { name: 'Open folder' }).click();
    await demo.getByRole('button', { name: 'Share what is ticked' }).click();
    await expect(demo.locator('[data-state]')).toContainText(shared);
  }
});

test('the-half-ticked-box-that-showed-empty: only the property makes it mixed', async ({ page }) => {
  for (const [state, looks] of [['broken', 'looks empty'], ['fixed', 'looks half ticked']] as const) {
    const demo = await openDemo(page, 'the-half-ticked-box-that-showed-empty', state);
    await expect(demo.locator('[data-state]')).toContainText(looks);
    await demo.getByRole('checkbox', { name: 'Onion' }).check();
    await expect(demo.locator('[data-state]')).toContainText('looks ticked');
  }
});

test('the-ticked-folder-that-opened-unticked: unticking one file is not an error', async ({ page }) => {
  const demo = await openDemo(page, 'the-ticked-folder-that-opened-unticked', 'fixed');
  await demo.getByRole('checkbox', { name: 'Folder trip' }).check();
  await demo.getByRole('button', { name: 'Open folder' }).click();
  await demo.getByRole('checkbox', { name: 'notes.md' }).uncheck();
  await expect(demo.getByRole('checkbox', { name: 'Folder trip' })).toBeChecked({ indeterminate: true });
  await demo.getByRole('button', { name: 'Share what is ticked' }).click();
  await expect(demo.locator('[data-state]')).toHaveText('2 of 3 files would be shared.');
  await expect(demo.locator('[data-state]')).toHaveClass('dk-ok');
});

test('the-locked-field-that-saved-as-blank: only the read-only email survives a save', async ({ page }) => {
  for (const [state, text] of [['broken', 'The email is now empty'], ['fixed', 'Email is still priya@example.com']] as const) {
    const demo = await openDemo(page, 'the-locked-field-that-saved-as-blank', state);
    await demo.getByLabel('Name').fill('Priya R. Rao');
    await demo.getByRole('button', { name: 'Save' }).click();
    await expect(demo.locator('[data-state]')).toContainText(text);
  }
});

test('the-save-button-that-did-nothing: a hidden required field stops the form until it is shown', async ({ page }) => {
  const broken = await openDemo(page, 'the-save-button-that-did-nothing', 'broken');
  await broken.getByRole('button', { name: 'Save' }).click();
  await expect(broken.locator('[data-state]')).toContainText('Nothing was sent');
  await expect(broken.getByLabel('Postcode')).toBeHidden();
  const fixed = await openDemo(page, 'the-save-button-that-did-nothing', 'fixed');
  await fixed.getByRole('button', { name: 'Save' }).click();
  await expect(fixed.getByLabel('Postcode')).toBeFocused();
  await fixed.getByLabel('Postcode').fill('YO1 7HH');
  await fixed.getByRole('button', { name: 'Save' }).click();
  await expect(fixed.locator('[data-state]')).toContainText('Saved');
});

test('the-form-that-emptied-itself: only updated defaults keep the name through a reset', async ({ page }) => {
  for (const [state, name] of [['broken', ''], ['fixed', 'Ana Silva']] as const) {
    const demo = await openDemo(page, 'the-form-that-emptied-itself', state);
    await demo.getByLabel('Name').fill('Ana Silva');
    await demo.getByLabel('Email').fill('ana');
    await demo.getByRole('button', { name: 'Sign up' }).click();
    await expect(demo.getByLabel('Name')).toHaveValue(name);
    // A sign up that succeeds still clears the form.
    await demo.getByLabel('Email').fill('ana@example.com');
    await demo.getByRole('button', { name: 'Sign up' }).click();
    await expect(demo.getByLabel('Name')).toHaveValue('');
  }
});

test('the-form-that-was-red-before-anyone-typed: only :user-invalid waits', async ({ page }) => {
  const broken = await openDemo(page, 'the-form-that-was-red-before-anyone-typed', 'broken');
  await expect(broken.locator('[data-state]')).toHaveText('Fields marked wrong: 2 of 2.');
  const fixed = await openDemo(page, 'the-form-that-was-red-before-anyone-typed', 'fixed');
  await expect(fixed.locator('[data-state]')).toHaveText('Fields marked wrong: 0 of 2.');
  // A screen reader must not be given the error before anyone has tried.
  await expect(fixed.getByLabel('Name')).toHaveAccessibleDescription('');
  await fixed.getByLabel('Email').pressSequentially('ana@');
  await fixed.getByLabel('Email').press('Tab');
  await expect(fixed.locator('[data-state]')).toHaveText('Fields marked wrong: 1 of 2.');
  await fixed.getByRole('button', { name: 'Create account' }).click();
  await expect(fixed.locator('[data-state]')).toHaveText('Fields marked wrong: 2 of 2.');
  await expect(fixed.getByLabel('Name')).toHaveAccessibleDescription('Enter your name.');
});

test('one-typo-took-the-whole-rule: only the :is() version styles the button', async ({ page }) => {
  for (const [state, colour] of [['broken', 'rgba(0, 0, 0, 0)'], ['fixed', 'rgb(255, 215, 0)']] as const) {
    const demo = await openDemo(page, 'one-typo-took-the-whole-rule', state);
    const button = demo.getByRole('button', { name: 'Pay now' });
    await button.hover();
    await expect(button).toHaveCSS('background-color', colour);
  }
});

test('the-card-link-with-nothing-to-say: one link round both has a name', async ({ page }) => {
  for (const [state, line] of [['broken', '2 links, 1 with no name.'], ['fixed', '1 link, named Steel kettle.']] as const) {
    const demo = await openDemo(page, 'the-card-link-with-nothing-to-say', state);
    await demo.getByRole('button', { name: 'List the links' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
    await expect(demo.locator('[data-card]').getByRole('link')).toHaveCount(state === 'broken' ? 2 : 1);
  }
});

test('the-photo-component-that-hid-every-picture: only a missing alt can be reported', async ({ page }) => {
  for (const [state, line] of [['broken', '2 of 3 photos are hidden'], ['fixed', 'reports 2 photos with no alt']] as const) {
    const demo = await openDemo(page, 'the-photo-component-that-hid-every-picture', state);
    await demo.getByRole('button', { name: 'Run the check' }).click();
    await expect(demo.locator('[data-state]')).toContainText(line);
  }
});

test('the-report-that-printed-one-page: released styles print every line', async ({ page }) => {
  const broken = await openDemo(page, 'the-report-that-printed-one-page', 'broken');
  await broken.getByRole('button', { name: 'Preview the printout' }).click();
  await expect(broken.locator('[data-state]')).toHaveText(/^[1-9] of 30 lines reach the paper\.$/);
  const fixed = await openDemo(page, 'the-report-that-printed-one-page', 'fixed');
  await fixed.getByRole('button', { name: 'Preview the printout' }).click();
  await expect(fixed.locator('[data-state]')).toHaveText('30 of 30 lines reach the paper.');
});

test('the-focus-that-went-under-the-header: only scroll-padding keeps tabbed focus in sight', async ({ page }) => {
  for (const [state, hides] of [['broken', true], ['fixed', false]] as const) {
    const demo = await openDemo(page, 'the-focus-that-went-under-the-header', state);
    await demo.getByRole('link', { name: 'Order 1012' }).focus();
    const seen: string[] = [];
    for (let order = 1011; order >= 1001; order--) {
      await page.keyboard.press('Shift+Tab');
      await expect(demo.locator('[data-state]')).toContainText(`Order ${order} has focus`);
      seen.push((await demo.locator('[data-state]').textContent())!);
    }
    expect(seen.some((line) => line.includes('under the header'))).toBe(hides);
  }
});

test('the-postcode-that-lost-its-zero: only the text version keeps the zero', async ({ page }) => {
  for (const [state, sent] of [['broken', '{"zip":2134}'], ['fixed', '{"zip":"02134"}']] as const) {
    const demo = await openDemo(page, 'the-postcode-that-lost-its-zero', state);
    await demo.getByRole('button', { name: 'Save address' }).click();
    await expect(demo.locator('[data-sent]')).toHaveText(sent);
  }
});

test('the-name-field-that-froze-the-tab: the unambiguous pattern stays fast', async ({ page }) => {
  const broken = await openDemo(page, 'the-name-field-that-froze-the-tab', 'broken');
  await broken.getByRole('button', { name: 'Time the check' }).click();
  await expect(broken.getByRole('listitem')).toHaveCount(4);
  await expect(broken.locator('[data-state]')).toContainText(/about four times|gave up early/);
  const fixed = await openDemo(page, 'the-name-field-that-froze-the-tab', 'fixed');
  await fixed.getByRole('button', { name: 'Time the check' }).click();
  await expect(fixed.locator('[data-state]')).toHaveText('Every length took under 5 ms.');
});

test('the-february-with-no-bill: only dates counted from the start give every month a bill', async ({ page }) => {
  const broken = await openDemo(page, 'the-february-with-no-bill', 'broken');
  await expect(broken.locator('[data-state]')).toHaveText('No bill in February.');
  await expect(broken.getByRole('listitem').first()).toHaveText('3 March');
  const fixed = await openDemo(page, 'the-february-with-no-bill', 'fixed');
  await expect(fixed.getByRole('listitem')).toHaveText(['28 February', '31 March', '30 April', '31 May']);
});

test('the-city-nobody-could-pick: only the version that holds focus takes a slow click', async ({ page }) => {
  for (const [state, value] of [['broken', ''], ['fixed', 'Lisbon']] as const) {
    const demo = await openDemo(page, 'the-city-nobody-could-pick', state);
    await demo.getByLabel('City').click();
    await demo.getByRole('button', { name: 'Lisbon' }).click({ delay: 300 });
    await expect(demo.getByLabel('City')).toHaveValue(value);
  }
  // A keyboard user can still tab into the list and choose.
  const demo = await openDemo(page, 'the-city-nobody-could-pick', 'fixed');
  await demo.getByLabel('City').fill('L');
  await demo.getByLabel('City').press('Tab');
  await expect(demo.getByRole('button', { name: 'Lisbon' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(demo.getByLabel('City')).toHaveValue('Lisbon');
  // Escape from inside the list returns to the field.
  await demo.getByLabel('City').fill('Li');
  await demo.getByLabel('City').press('Tab');
  await page.keyboard.press('Escape');
  await expect(demo.getByLabel('City')).toBeFocused();
  await expect(demo.getByRole('button', { name: 'Lisbon' })).toBeHidden();
});

test('the-menu-that-closed-on-the-way-to-it: the pointer can rest in the bridge', async ({ page }) => {
  for (const [state, open, line] of [['broken', false, '16px under the button belong to neither box. Rest there and the menu closes.'], ['fixed', true, 'No gap: the menu box starts where the button ends.']] as const) {
    const demo = await openDemo(page, 'the-menu-that-closed-on-the-way-to-it', state);
    const button = demo.getByRole('button', { name: 'Products' });
    const link = demo.getByRole('link', { name: 'Kettles' });
    await button.hover();
    await expect(link).toBeVisible();
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + 10, box.y + box.height + 8);
    if (open) await expect(link).toBeVisible(); else await expect(link).toBeHidden();
    // A click jumps straight to the link, so it works with the gap or without.
    await button.hover();
    await link.click();
    await demo.getByRole('button', { name: 'Measure the gap' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
  }
});

test('the-test-that-could-not-fail: only the awaited check fails the test', async ({ page }) => {
  for (const [state, lines, verdict] of [
    ['broken', ['PASS total includes tax', 'Later, after the result: expected 100, got 90'], 'The test passed. Its check failed afterwards.'],
    ['fixed', ['FAIL total includes tax: expected 100, got 90'], 'The test failed, as it should.'],
  ] as const) {
    const demo = await openDemo(page, 'the-test-that-could-not-fail', state);
    await demo.getByRole('button', { name: 'Run the test' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(verdict);
    await expect(demo.locator('[data-log] li')).toHaveText([...lines]);
  }
});

test('the-next-person-saw-your-orders: only a cleared cache asks again', async ({ page }) => {
  for (const [state, items, requests, line] of [
    ['broken', ['Steel kettle', 'Two mugs'], 'Requests made: 1', 'Ben is looking at the orders of Asha.'],
    ['fixed', ['Desk lamp'], 'Requests made: 2', 'Ben sees their own orders.'],
  ] as const) {
    const demo = await openDemo(page, 'the-next-person-saw-your-orders', state);
    await demo.getByRole('button', { name: 'Sign out, sign in as Ben' }).click();
    await expect(demo.locator('[data-orders] li')).toHaveText([...items]);
    await expect(demo.locator('[data-requests]')).toHaveText(requests);
    await expect(demo.locator('[data-state]')).toHaveText(line);
  }
});

test('the-new-message-that-dragged-the-page: only scrollTop leaves the form alone', async ({ page }) => {
  for (const [state, line] of [['broken', /^The form scrolled \d+px away/], ['fixed', 'Only the chat scrolled. The form stayed put.']] as const) {
    const demo = await openDemo(page, 'the-new-message-that-dragged-the-page', state);
    await demo.getByRole('button', { name: 'A message arrives' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
  }
});

test('the-delete-that-said-it-failed: a 204 is a success', async ({ page }) => {
  for (const [state, line] of [['broken', 'Could not delete: the reply was not JSON.'], ['fixed', 'Deleted.']] as const) {
    const demo = await openDemo(page, 'the-delete-that-said-it-failed', state);
    await demo.getByRole('button', { name: 'Delete' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
    await expect(demo.locator('[data-server]')).toHaveText('On the server: 0 invoices');
  }
});

test('the-export-that-printed-twenty-rows: only a synchronous render prints every line', async ({ page }) => {
  for (const [state, count] of [['broken', 20], ['fixed', 500]] as const) {
    const demo = await openDemo(page, 'the-export-that-printed-twenty-rows', state);
    await demo.getByRole('button', { name: 'Print' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(`When the print took the page, it held ${count} of 500 lines.`);
  }
});

test('the-spinner-that-never-stopped: only a kept promise reaches the screen', async ({ page }) => {
  for (const [state, line] of [['broken', '20 loads started and the list is not on screen. The demo stops here.'], ['fixed', '1 load started and the list is on screen.']] as const) {
    const demo = await openDemo(page, 'the-spinner-that-never-stopped', state);
    await demo.getByRole('button', { name: 'Show the list' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line, { timeout: 15_000 });
  }
});

test('the-polling-that-piled-up: asking after each reply leaves one request out', async ({ page }) => {
  for (const [state, line] of [['broken', /At most ([2-9]|\d\d) requests were waiting at once\.$/], ['fixed', /At most 1 request was waiting at once\.$/]] as const) {
    const demo = await openDemo(page, 'the-polling-that-piled-up', state);
    await demo.getByRole('button', { name: 'Poll for 3 seconds' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line, { timeout: 20_000 });
  }
});

test('the-debounce-that-never-waited: one timer sends one request', async ({ page }) => {
  for (const [state, line] of [['broken', '5 requests sent: h, ho, hou, hous, house'], ['fixed', '1 request sent: house']] as const) {
    const demo = await openDemo(page, 'the-debounce-that-never-waited', state);
    await demo.getByRole('button', { name: 'Type "house"' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line, { timeout: 15_000 });
  }
});

test('the-display-name-that-ran-as-code: only escaped data stays data', async ({ page }) => {
  for (const [state, closes, opens] of [
    ['broken', 'The page now has 2 scripts. The second one is: window.stolen = 1', 'The script swallowed the rest of the page. Welcome is gone and the data does not parse.'],
    ['fixed', 'One script, Welcome is on the page, and the name reads back unchanged.', 'One script, Welcome is on the page, and the name reads back unchanged.'],
  ] as const) {
    const demo = await openDemo(page, 'the-display-name-that-ran-as-code', state);
    await demo.getByRole('button', { name: 'A name that closes the tag' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(closes);
    await demo.getByRole('button', { name: 'A name that only opens things' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(opens);
  }
});

test('the-password-box-that-refused-paste: paste fills the field once nothing cancels it', async ({ page }) => {
  for (const [state, line, value] of [['broken', 'Your paste was cancelled. The field is as it was.', ''], ['fixed', 'Pasted. The field holds 28 characters.', 'tidal-Copper-41-lantern-Moss']] as const) {
    const demo = await openDemo(page, 'the-password-box-that-refused-paste', state);
    await demo.getByRole('button', { name: 'Paste a sample password' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
    await expect(demo.locator('[data-field]')).toHaveValue(value);
  }
});

// Every line of the snapshots printed under these demos must stay true of the demo.
for (const [slug, selector] of [
  ['the-card-link-with-nothing-to-say', '[data-card]'],
  ['table-headers-scope', '[data-table]'],
  ['heading-hierarchy-one-h1', '.cbk-hh'],
] as const) {
  test(`the snapshots printed for ${slug} match its demo`, async ({ page }) => {
    for (const [state, other] of [['broken', 'fixed'], ['fixed', 'broken']] as const) {
      const demo = await openDemo(page, slug, state);
      const printed = async (name: string) => (await page.locator(`pre[data-tree="${name}"] code`).textContent()) ?? '';
      const part = demo.locator(selector);
      // A template allows extra nodes, so a link that should be gone would still pass. Compare the card exactly.
      if (selector === '[data-card]') expect(await part.ariaSnapshot()).toBe(await printed(state));
      else {
        await expect(part).toMatchAriaSnapshot(await printed(state));
        await expect(part).not.toMatchAriaSnapshot(await printed(other), { timeout: 1000 });
      }
    }
  });
}

test('the-box-that-lost-letters: only text set at once keeps the letters and the cursor', async ({ page }) => {
  for (const [state, typed, value, edited] of [
    ['broken', 'The box holds "d". 7 keystrokes got lost.', 'd', 'The cursor jumped from position 4 to position 5, the end.'],
    ['fixed', 'The box holds "keyboard" and the cursor is at position 8, where you were typing.', 'keyboard', 'The box holds "hello" and the cursor is at position 4, where you were typing.'],
  ] as const) {
    const demo = await openDemo(page, 'the-box-that-lost-letters', state);
    await demo.getByRole('button', { name: 'Type "keyboard" quickly' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(typed);
    await expect(demo.locator('[data-field]')).toHaveValue(value);
    await demo.getByRole('button', { name: 'Fix the typo in "helo"' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(edited);
    await expect(demo.locator('[data-field]')).toHaveValue('hello');
  }
});

test('the-thumbnails-that-downloaded-the-poster: sizes decides which file loads', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [state, line] of [['broken', 'Chosen widths: 1600, 1600, 1600 px.'], ['fixed', 'Chosen widths: 240, 240, 240 px.']] as const) {
    const demo = await openDemo(page, 'the-thumbnails-that-downloaded-the-poster', state);
    await expect.poll(async () => {
      await demo.getByRole('button', { name: 'Which files did it choose?' }).click();
      return demo.locator('[data-state]').textContent();
    }).toContain(line);
  }
});

test('the-panel-that-just-appeared: only a starting style makes it fade', async ({ page }) => {
  for (const [state, line] of [['broken', 'It appeared at once: no transition ran.'], ['fixed', 'It faded in: a transition ran.']] as const) {
    const demo = await openDemo(page, 'the-panel-that-just-appeared', state);
    await demo.getByRole('button', { name: 'Filters' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
  }
});

test('the-basket-that-held-012-items: only the checked reply is refused', async ({ page }) => {
  for (const [state, line] of [['broken', 'Items in your basket: 012'], ['fixed', 'The basket could not be read: a quantity is not a number.']] as const) {
    const demo = await openDemo(page, 'the-basket-that-held-012-items', state);
    await demo.getByRole('button', { name: 'Load the basket' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
  }
});

test('the-reminder-sent-four-times: only the corrected key stops the retries', async ({ page }) => {
  for (const [state, line] of [['broken', 'The reminder was attempted 4 times.'], ['fixed', 'The reminder was attempted 1 time.']] as const) {
    const demo = await openDemo(page, 'the-reminder-sent-four-times', state);
    await demo.getByRole('button', { name: 'Send the reminder' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
  }
});

test('the-coupon-that-took-the-total-with-it: the summary survives only when the empty case is handled', async ({ page }) => {
  for (const [state, line, summary] of [['broken', /^The summary is blank. TypeError: /, ''], ['fixed', 'The summary still shows.', 'Total: 24.00. No coupon applied.']] as const) {
    const demo = await openDemo(page, 'the-coupon-that-took-the-total-with-it', state);
    await expect(demo.locator('[data-summary]')).toHaveText('Total: 24.00. Coupon: SPRING10.');
    await demo.getByRole('button', { name: 'Remove the coupon' }).click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
    await expect(demo.locator('[data-summary]')).toHaveText(summary);
  }
});

test('the-toggle-that-still-looked-on: only separate looks show that it is off', async ({ page }) => {
  for (const [state, line] of [['broken', 'Alerts are off, but after that press the button still looked on.'], ['fixed', 'Alerts are off, and after that press the button looked off.']] as const) {
    const demo = await openDemo(page, 'the-toggle-that-still-looked-on', state);
    const toggle = demo.getByRole('button', { name: 'Price alerts' });
    await toggle.click();
    await expect(demo.locator('[data-state]')).toHaveText('Alerts are on, and the button is filled.');
    await toggle.click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  }
});

test('the-button-that-changed-after-a-visit: only scoped styles leave Home alone', async ({ page }) => {
  for (const [state, settings, billing] of [['broken', 'dashed', 'dotted'], ['fixed', 'solid', 'solid']] as const) {
    const demo = await openDemo(page, 'the-button-that-changed-after-a-visit', state);
    const line = demo.locator('[data-state]');
    await demo.getByRole('button', { name: 'Open Settings' }).click();
    await expect(line).toHaveText(`You opened Settings. The Home button's underline is ${settings}.`);
    await demo.getByRole('button', { name: 'Open Billing' }).click();
    await expect(line).toHaveText(`You opened Billing. The Home button's underline is ${billing}.`);
    await demo.getByRole('button', { name: 'Open Settings' }).click();
    await expect(line).toHaveText(`You opened Settings. The Home button's underline is ${billing}.`);
    await demo.getByRole('button', { name: 'Reload' }).click();
    await expect(line).toHaveText("Reloaded. The Home button's underline is solid.");
  }
});

test('the-toggle-that-still-looked-on: the same holds under forced colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  for (const [state, line] of [['broken', 'Alerts are off, but after that press the button still looked on.'], ['fixed', 'Alerts are off, and after that press the button looked off.']] as const) {
    const demo = await openDemo(page, 'the-toggle-that-still-looked-on', state);
    const toggle = demo.getByRole('button', { name: 'Price alerts' });
    await toggle.click();
    await expect(demo.locator('[data-state]')).toHaveText('Alerts are on, and the button is filled.');
    await toggle.click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  }
});

test('the-button-that-changed-after-a-visit: the same holds under forced colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  for (const [state, settings, billing] of [['broken', 'dashed', 'dotted'], ['fixed', 'solid', 'solid']] as const) {
    const demo = await openDemo(page, 'the-button-that-changed-after-a-visit', state);
    const line = demo.locator('[data-state]');
    await demo.getByRole('button', { name: 'Open Settings' }).click();
    await expect(line).toHaveText(`You opened Settings. The Home button's underline is ${settings}.`);
    await demo.getByRole('button', { name: 'Open Billing' }).click();
    await expect(line).toHaveText(`You opened Billing. The Home button's underline is ${billing}.`);
    await demo.getByRole('button', { name: 'Open Settings' }).click();
    await expect(line).toHaveText(`You opened Settings. The Home button's underline is ${billing}.`);
    await demo.getByRole('button', { name: 'Reload' }).click();
    await expect(line).toHaveText("Reloaded. The Home button's underline is solid.");
  }
});

test('the-words-typed-before-the-app-arrived: only the handover keeps the draft', async ({ page }) => {
  for (const [state, value, line] of [
    ['broken', '', 'The app started. You typed 8 characters and the box is now empty.'],
    ['fixed', 'helo wor', 'The app started. You typed 8 characters and the box kept them.'],
  ] as const) {
    const demo = await openDemo(page, 'the-words-typed-before-the-app-arrived', state);
    await demo.getByRole('button', { name: 'Load the page' }).click();
    const box = demo.getByRole('textbox', { name: 'Message' });
    await expect(box).toBeFocused();
    await page.keyboard.type('helo wor');
    await expect(demo.locator('[data-state]')).toHaveText(line, { timeout: 8000 });
    await expect(box).toHaveValue(value);
    if (state === 'fixed') await expect(box).toBeFocused();
  }
});

test('the-seat-map-with-no-seats: only buttons inside let the keyboard take a seat', async ({ page }) => {
  for (const state of ['broken', 'fixed'] as const) {
    const demo = await openDemo(page, 'the-seat-map-with-no-seats', state);
    await demo.getByRole('button', { name: 'Choose a row' }).focus();
    await page.keyboard.press('Tab');
    if (state === 'broken') {
      await expect(demo.getByRole('button', { name: 'Pay' })).toBeFocused();
      await expect(demo.locator('canvas button')).toHaveCount(0);
    } else {
      await page.keyboard.press('Tab');
      const second = demo.locator('canvas button').nth(1);
      await expect(second).toBeFocused();
      await page.keyboard.press('Space');
      await expect(second).toHaveAttribute('aria-pressed', 'true');
      await expect(demo.locator('[data-state]')).toHaveText('Taken: A2.');
    }
    await demo.locator('canvas').click({ position: { x: 150, y: 28 } });
    await expect(demo.locator('[data-state]')).toHaveText(state === 'broken' ? 'Taken: A3.' : 'Taken: A2, A3.');
  }
});

test('the-budget-that-passed-while-the-bundle-grew: only the ratchet stops the regrowth', async ({ page }) => {
  for (const [state, line] of [
    ['broken', 'Size 295 kB, ceiling 300 kB. Every check was green.'],
    ['fixed', 'Size 234 kB, ceiling 235 kB. 3 changes had to explain themselves.'],
  ] as const) {
    const demo = await openDemo(page, 'the-budget-that-passed-while-the-bundle-grew', state);
    const merge = demo.getByRole('button', { name: 'Merge the next change' });
    for (let i = 0; i < 5; i++) await merge.click();
    await expect(demo.locator('[data-state]')).toHaveText(line);
    await expect(merge).toBeDisabled();
  }
});

test('the-list-that-preloaded-every-row-you-scrolled-past: scrolling under a still pointer is not intent', async ({ page }) => {
  for (const state of ['broken', 'fixed'] as const) {
    const demo = await openDemo(page, 'the-list-that-preloaded-every-row-you-scrolled-past', state);
    const list = demo.locator('[data-list]');
    const count = demo.locator('[data-count]');
    await list.scrollIntoViewIfNeeded();
    const box = (await list.boundingBox())!;
    // Put the pointer on the list once, then leave it where it is.
    await page.mouse.move(box.x + 40, box.y + 20);
    await page.waitForTimeout(250);
    const before = Number(await count.textContent());
    for (let i = 0; i < 10; i++) {
      await list.evaluate((el) => el.scrollBy(0, 44));
      await page.waitForTimeout(120);
    }
    if (state === 'broken') {
      await expect.poll(async () => Number(await count.textContent())).toBeGreaterThan(before);
    } else {
      await expect(count).toHaveText(String(before));
      // Clicking without moving focuses the link, and that is not a reason to preload.
      await page.mouse.down();
      await page.mouse.up();
      await page.waitForTimeout(250);
      await expect(count).toHaveText(String(before));
      // A real movement onto a row is intent, and still preloads it.
      await page.mouse.move(box.x + 60, box.y + 70);
      await expect.poll(async () => Number(await count.textContent())).toBe(before + 1);
    }
  }
});

