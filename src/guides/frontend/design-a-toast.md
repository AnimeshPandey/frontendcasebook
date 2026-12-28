---
title: "Component round: design a toast"
description: "Design notifications that are announced, stay long enough, never trap the only way to undo, and a small tested reference."
order: 41
checked: 2026-12-28
sources:
  - name: "W3C ARIA APG, Alert pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/alert/
  - name: "WCAG 2.2"
    url: https://www.w3.org/TR/WCAG22/
  - name: "Playwright, Clock"
    url: https://playwright.dev/docs/clock
cases: [toast-stack-limit, aria-live-polite-errors]
book: [21-accessible-patterns]
related: [frontend/testing-with-a-screen-reader, frontend/design-a-tabs-component]
---

## In brief

A toast is a short message that appears and goes. The going is the problem: people miss it, and sometimes it took the only Undo button with it.

## How it works

### Agree the contract first

- What may be a toast? Confirmations, yes. Errors that need action, and anything that must be read, no.
- How long, and can the reader stop it? WCAG asks that people get enough time, and the alert pattern advises against alerts that disappear by themselves.
- How many at once, and what happens to the rest?
- Who may call it: any code, or a few features?

### The reference

The region with `role="status"` is in the page from the start, so that new text in it can be announced. It also has `aria-atomic="false"`, because a status region is otherwise treated as one piece and may be read out whole each time. A toast with an action stays. A plain one leaves, unless the pointer or focus is on it. There is no queue or limit yet.

```js
export function createToaster(region, { duration = 5000 } = {}) {
  return function show(message, action) {
    const toast = document.createElement('div');
    const text = document.createElement('span');
    text.textContent = message;
    toast.append(text);

    let timer;
    let hovered = false;
    let focused = false;
    let gone = false;
    let cameFrom;
    const remove = () => {
      if (gone) return; // removing a focused toast fires focusout again
      gone = true;
      clearTimeout(timer);
      const hadFocus = toast.contains(document.activeElement);
      toast.remove();
      if (hadFocus && cameFrom?.isConnected) cameFrom.focus();
    };
    // A toast with a button stays until the reader acts or dismisses it.
    const schedule = () => {
      clearTimeout(timer);
      if (!gone && !action && !hovered && !focused) timer = setTimeout(remove, duration);
    };

    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.addEventListener('click', () => { action.run(); remove(); });
      toast.append(' ', button);
    }
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.textContent = 'Dismiss';
    dismiss.addEventListener('click', remove);
    toast.append(' ', dismiss);

    toast.addEventListener('mouseenter', () => { hovered = true; schedule(); });
    toast.addEventListener('mouseleave', () => { hovered = false; schedule(); });
    toast.addEventListener('focusin', (event) => {
      if (!toast.contains(event.relatedTarget)) cameFrom = event.relatedTarget;
      focused = true;
      schedule();
    });
    toast.addEventListener('focusout', () => { focused = false; schedule(); });
    region.append(toast);
    schedule();
  };
}
```

### Its tests

Save them as `toast.js` and `toast.spec.js`, next to a `package.json` containing `{"type": "module"}`, then run `npx playwright test toast` in a project with `@playwright/test` installed.

```js
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const source = readFileSync('toast.js', 'utf8');
const html = `
<button type="button">Archive</button>
<div id="toasts" role="status" aria-atomic="false"></div>
<script type="module">${source}
window.show = createToaster(document.getElementById('toasts'), { duration: 1000 });</script>`;

test('a plain toast leaves, a toast with an action stays', async ({ page }) => {
  await page.clock.install();
  await page.setContent(html);
  await page.evaluate(() => {
    show('Saved');
    show('Message archived', { label: 'Undo', run: () => {} });
  });
  await page.clock.fastForward(5000);
  await expect(page.getByText('Saved')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
});

test('the timer stops while the toast has focus', async ({ page }) => {
  await page.clock.install();
  await page.setContent(html);
  await page.evaluate(() => show('Saved'));
  await page.getByRole('button', { name: 'Dismiss' }).focus();
  await page.clock.fastForward(5000);
  await expect(page.getByText('Saved')).toBeVisible();
});

test('moving the mouse away does not dismiss a focused toast', async ({ page }) => {
  await page.clock.install();
  await page.setContent(html);
  await page.evaluate(() => show('Saved'));
  await page.getByRole('button', { name: 'Dismiss' }).focus();
  await page.getByText('Saved').hover();
  await page.mouse.move(600, 600);
  await page.clock.fastForward(5000);
  await expect(page.getByText('Saved')).toBeVisible();
});

test('dismissing a focused toast sends focus back', async ({ page }) => {
  await page.setContent(html);
  await page.getByRole('button', { name: 'Archive' }).focus();
  await page.evaluate(() => show('Saved'));
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Dismiss' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Saved')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Archive' })).toBeFocused();
});
```

## Where it breaks in production

### Never announced

A live region created together with its message may be missed. Keep the region and add to it.

### Gone while being read

A timer that runs under the pointer or with focus inside removes what the reader is using. The third test covers a case that is easy to get wrong: leaving with the mouse must not restart the timer while focus is still there.

### The button is out of reach

A keyboard reader may have to Tab a long way to a toast at the end of the page before it goes. Keep actions available somewhere else as well, such as an undo in the page or a list of recent messages.

### Focus falls away

Dismissing a focused toast removes the focused element. The reference returns focus to where it came from, if that is still in the page.

## Trade-offs

A global function is easy to call and invites a toast for everything. A limit with a queue keeps the screen usable and delays news that may then be old. Pausing timers in hidden tabs helps readers who switch away. An inline message next to the control is often better than any toast.

## Interview questions

### Why might a screen reader say nothing? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The message was added with its own live region, or the text was never changed inside a region that already existed. Keep one region and put messages into it.

**Follow-ups**

- When is role alert right?
- Should focus move to the toast?

**Red flags**

- Moving focus to every toast.
- Using alert for "Saved".

</details>

### Ten messages arrive at once. What do you show? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A few, with the rest queued or grouped into one with a count. Repeated messages collapse. Errors are not pushed out by successes.

**Follow-ups**

- What happens to the queue on a route change?
- How is the order announced?

**Red flags**

- A stack that covers the page.
- Dropping messages silently.

</details>

### Product wants "Undo" in a toast that lasts four seconds. What do you say? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Four seconds is too short for many people and impossible to reach for some. Keep the toast until dismissed or give a longer, pausable time, and offer the same undo in a place that stays. Make the delete reversible on the server so that undo is safe.

**Follow-ups**

- How long would you keep the deleted item?
- What if the reader closes the tab at once?

**Red flags**

- Delaying the request until the toast goes, with nothing handling a closed tab.
- Shipping it without raising the problem.

</details>

## Practise

**Exercise.** Show at most three toasts. Extra messages wait and appear as others leave. Write a test with five messages first.

**Expected result.** Only three are in the page at once, the fourth appears when one is dismissed, and a queued message starts its timer only when shown. The existing tests still pass.
