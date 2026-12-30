---
title: "Tests that need a real browser: what jsdom passes"
description: "A covered Save button and a cut off title pass in jsdom. Run them in Vitest browser mode, and see which kind of click still misses the fault."
order: 95
checked: 2026-12-30
sources:
  - name: "Vitest, Browser Mode"
    url: https://vitest.dev/guide/browser/
  - name: "Vitest, Interactivity API"
    url: https://vitest.dev/api/browser/interactivity
  - name: "jsdom, unimplemented parts of the web platform"
    url: https://github.com/jsdom/jsdom#unimplemented-parts-of-the-web-platform
  - name: "MDN, HTMLElement click()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/click
cases: [the-test-that-could-not-fail, testing-library-user-first]
related: [frontend/choosing-what-to-test, frontend/flaky-tests-and-ci-time]
---

## In brief

jsdom gives a test a DOM and no layout. Every width is zero and nothing covers anything, so faults of size and overlap pass. Vitest's browser mode runs the same test files in a real browser. It only helps if the test also acts like a person: `element.click()` reaches a button that no pointer can.

## How it works

A page has a Save button, a title with a fixed width, and a cookie banner that by mistake covers the whole window.

```js
test('a click saves', async () => {
  const onSave = vi.fn();
  mount(onSave);
  document.querySelector('button').click();
  expect(onSave).toHaveBeenCalledOnce();
});

test('the title is not cut off', () => {
  mount(() => {});
  const title = document.querySelector('.title');
  expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
});
```

A third test clicks through a locator, which Vitest carries out with the browser's own input:

```js
import { page } from 'vitest/browser';

await page.getByRole('button', { name: 'Save' }).click({ timeout: 1000 });
```

With Vitest 5.1.2 on 30 December 2026:

| Test | jsdom | Chromium |
|---|---|---|
| `element.click()` saves | passes | passes |
| Title is not cut off | passes, comparing 0 with 0 | fails, 389 px in 128 px |
| Locator click saves | needs a browser | fails: the banner intercepts the click |

The first row is the one to remember. Moving a test into a browser changes nothing if it still calls methods on elements.

One configuration can run both, so only the tests that need a browser pay for one:

```js
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'jsdom', environment: 'jsdom', include: ['**/*.test.js'], exclude: ['**/*.browser.test.js'] } },
      {
        test: {
          name: 'browser',
          include: ['**/*.browser.test.js'],
          browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] },
        },
      },
    ],
  },
});
```

## Where it breaks in production

- **Styles the test never loads.** A browser test of a component without the app's stylesheet checks a page nobody sees. Import the styles, or set them up once for the project.
- **One window size.** A banner can cover a button only on a short screen. Run the important flows at a phone's size too.
- **Passing for the wrong reason.** A check that can pass on zero proves nothing in jsdom. Make each test fail once before trusting it.
- **One engine.** Chromium alone says nothing about Safari.

## Trade-offs

A browser is slower to start and needs installing in CI. jsdom is quick and is enough for logic, state and most of what a component renders. Put the tests that depend on size, overlap, focus order or scrolling in the browser, and leave the rest. Screenshot tests also see layout, but they tell you that something changed, not that a person can no longer save.

## Interview questions

### A button works in tests and users cannot click it. How can both be true? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The test calls the click handler through the element, which ignores what is drawn on top. A pointer hits whatever is in front. Test with a real browser and a click that goes through its input.

**Follow-ups**

- What does jsdom report as the button's size?
- How would you find what covers it?

**Red flags**

- Saying jsdom renders the page.

</details>

### Which of your component tests would you move to a browser? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The ones whose failure is about layout or real input: menus and popovers, anything sticky or overlapping, truncation, focus movement and scrolling. Keep logic in jsdom. Measure the time added and run the browser project in CI on every change.

**Follow-ups**

- How do you keep browser tests from flaking?
- What still needs an end to end test?

**Red flags**

- Moving everything, or nothing, without naming a fault each would catch.

</details>

### Your team wants to replace jsdom with browser mode for every test. What do you say? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask which escaped faults it would have caught. Run both as projects, move the tests whose faults are about layout or input, and compare run time and flakes for a few weeks before moving more. Fix `element.click()` calls as you move, or the new setup catches nothing new.

**Follow-ups**

- What would make you move everything?
- Who owns a flaky browser test?

**Red flags**

- Judging the change by test count and not by faults caught.

</details>

## Practise

**Exercise.** Add a full window overlay to a component you have tested, and run its tests.

**Expected result.** Tests that use `element.click()` still pass. A locator click in browser mode fails and names the element in the way.
