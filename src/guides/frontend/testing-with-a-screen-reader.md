---
title: "Testing with a screen reader"
description: "Start VoiceOver or NVDA, the few moves that find most problems, and an automated check that keeps the accessible names from regressing."
order: 37
checked: 2026-12-28
sources:
  - name: "WebAIM, Testing with screen readers"
    url: https://webaim.org/articles/screenreader_testing/
  - name: "WebAIM, Using VoiceOver"
    url: https://webaim.org/articles/voiceover/
  - name: "NVDA user guide"
    url: https://download.nvaccess.org/documentation/userGuide.html
  - name: "WebAIM, Screen reader user survey 10"
    url: https://webaim.org/projects/screenreadersurvey10/
  - name: "Playwright, accessibility snapshots"
    url: https://playwright.dev/docs/aria-snapshots
cases: [icon-link-with-no-name, aria-live-polite-errors]
book: [21-accessible-patterns, 126-accessibility-compliance-at-scale]
related: [frontend/accessibility-law-in-europe, frontend/forms-that-help]
---

## In brief

Automated checkers find missing names and low contrast. They cannot tell you that the names make no sense, that nothing is said after a click, or that focus went somewhere odd. Half an hour with a screen reader does.

## How it works

### Start one

On a Mac, press Command and F5 to turn VoiceOver on and off, and use it with Safari. A laptop may also need the fn key. In Safari's advanced settings, turn on the option to press Tab to highlight each item, or Tab will skip some. On Windows, NVDA is free and can be set to start with Control, Alt and N. Test on a phone too: most respondents to WebAIM's survey use a screen reader on mobile.

In WebAIM's survey of December 2023 and January 2024, JAWS and NVDA were the most common on desktop by a wide margin, with VoiceOver far behind. The sample was not controlled, so read it as a guide.

### Four passes

1. Move by headings. Does the outline describe the page?
2. Tab through the controls. Does each have a name that makes sense on its own?
3. Do the main task without looking at the screen.
4. Make it fail. Is the error spoken, and can you find the field?

NVDA's elements list, opened with NVDA and F7, shows all links or headings at once. Ten links called "Read more" are obvious there.

### Keep names from regressing

A live region announces a change that does not move focus. This test checks the roles and names the browser exposes. Save it as `basket.spec.mjs` and run `npx playwright test basket.spec.mjs`.

```js
import { test, expect } from '@playwright/test';

test('the basket button announces what happened', async ({ page }) => {
  await page.setContent(`<main>
    <h1>Basket</h1>
    <button type="button" onclick="document.getElementById('news').textContent = 'Added to basket'">Add to basket</button>
    <p id="news" role="status"></p>
  </main>`);
  await page.getByRole('button', { name: 'Add to basket' }).click();
  await expect(page.locator('main')).toMatchAriaSnapshot(`
    - main:
      - heading "Basket" [level=1]
      - button "Add to basket"
      - status: Added to basket
  `);
});
```

The test proves the structure and text. It does not prove what any screen reader says.

## Where it breaks in production

### The region appears with its message

A live region added to the page together with its text may not be announced. Keep the empty region in the page and change its text.

### Everything is assertive

`aria-live="assertive"` interrupts. Use `polite` for almost everything and keep interruption for what cannot wait.

### Focus is lost after an update

When the element that had focus is removed, focus is lost to the page body, and where a screen reader goes next can vary. Move it to the next sensible place.

## Trade-offs

Manual testing is slow and finds what matters. Snapshot tests are fast and only guard what someone already got right. Use both: a manual pass for each new flow, then a test that keeps it. People who use screen readers every day find problems you will not, so include them when you can.

## Interview questions

### How do you check that a page works with a screen reader? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Turn one on, move by headings, tab through controls, complete the main task and cause an error. Listen for names, states and whether changes are announced.

**Follow-ups**

- Which browser do you pair with VoiceOver?
- What does an automated checker miss?

**Red flags**

- "We run an automated checker."
- Never having turned a screen reader on.

</details>

### A save button shows a toast that is never read. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The toast is probably a new element with a new live region, which may be missed. Keep one region in the page and write the message into it. Do not move focus to a toast.

**Follow-ups**

- When would you use role alert?
- The toast disappears after two seconds. Is that a problem?

**Red flags**

- Adding aria-live to the whole page.
- Making every message assertive.

</details>

### How do you keep a large product accessible? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Accessible components with tests of their names and keyboard behaviour, automated checks in CI, a manual pass for new flows, a named owner, and feedback from people who use assistive technology. Track issues with the same seriousness as other bugs.

**Follow-ups**

- How do you handle a third party widget that fails?
- What do you measure?

**Red flags**

- One audit a year.
- An overlay script as the fix.

</details>

## Practise

**Exercise.** Change the button to an icon with no text in the snippet, run the test, then give it a name with `aria-label`.

**Expected result.** The test fails without a name and passes with `aria-label="Add to basket"`.
