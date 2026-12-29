---
title: "Testing: what to test at which level"
description: "Test what a person can see and do, pick the cheapest level that can fail for the right reason, and keep every test independent."
order: 54
checked: 2026-12-29
sources:
  - name: "Playwright, Best practices"
    url: https://playwright.dev/docs/best-practices
  - name: "Playwright, Auto-waiting"
    url: https://playwright.dev/docs/actionability
  - name: "Testing Library, About queries"
    url: https://testing-library.com/docs/queries/about/
cases: [testing-library-user-first, flaky-test-timers, snapshot-tests-smell, contract-tests-msw, e2e-smoke-critical-path]
book: [54-testing-architecture]
related: [frontend/flaky-tests-and-ci-time, frontend/what-a-green-build-misses]
---

## In brief

A test is useful when it fails for a real fault and stays quiet otherwise. Both halves matter.

## How it works

### Levels

Unit tests check logic with many inputs. Component tests check what one piece shows and does. End to end tests check that the parts are connected, so keep them for the paths that matter most.

### Find things as a person does

Queries by role and accessible name survive a restyle. Class names and component internals change without the behaviour changing.

### Waiting

Playwright waits for an element to be actionable before acting, and its web first assertions retry. A fixed sleep is either too short or wasted.

### Boundaries

Replace third party services with a controlled answer. Check the shape of your own API with a contract, so the replacement does not drift.

## Where it breaks in production

- A redesign breaks two hundred tests and no behaviour.
- Snapshots are updated without being read.
- Tests share an account and fail only in parallel.
- Everything is mocked, and the app breaks where the parts meet.
- A suite takes so long that people stop waiting for it.

## Trade-offs

- End to end tests give the most confidence per test and cost the most to run and keep.
- Mocks are fast and can lie about the real service.
- Coverage shows what never ran. It does not show that anything was checked.

## Interview questions

### Why is selecting by CSS class fragile? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Classes exist for styling and change with it. A role and a name describe what the person uses.

**Follow-ups**

- What if there is no accessible name?
- When is a test id fine?

**Red flags**

- Choosing long CSS paths to be more exact.

</details>

### A test fails once in twenty runs. What do you do? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Reproduce it by repeating, look at the trace, and find what it does not wait for or shares with other tests. Fix that. If it must be quarantined, give it an owner and a date.

**Follow-ups**

- Why is a longer timeout rarely the answer?
- What about retries?

**Red flags**

- Turning on retries and closing the ticket.

</details>

### Plan testing for a checkout rewrite. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** List what must never break, cover money and validation rules with many unit cases, component tests for the states, a few end to end paths on real browsers, contract checks with payment and API, and release behind a flag with monitoring.

**Follow-ups**

- What do you leave untested on purpose?
- How do you know the tests are worth their cost?

**Red flags**

- A target of 100 percent coverage as the plan.

</details>

## Practise

**Exercise.** The same button before and after a restyle. It needs `npm i playwright` and `npx playwright install chromium`. Save as `tests.cjs` and run `node tests.cjs`.

```js
const { chromium } = require('playwright');

const before = '<button class="btn-primary" onclick="this.textContent=\'Saved\'">Save</button>';
// The same screen after a restyle: a new class, nothing else.
const after = before.replace('btn-primary', 'button button--main');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, html] of [['before the restyle', before], ['after the restyle', after]]) {
    await page.setContent(html);
    console.log(name, {
      byClass: await page.locator('.btn-primary').count(),
      byRole: await page.getByRole('button', { name: 'Save' }).count(),
    });
  }
  await browser.close();
})();
```

**Expected result.** Before, both finders count 1. After, `byClass` is 0 and `byRole` is still 1.
