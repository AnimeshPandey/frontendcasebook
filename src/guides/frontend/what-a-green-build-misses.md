---
title: "What a green build does not tell you"
description: "What types, lint, coverage, snapshots and end to end tests each prove, what they leave open, and how to review a change where every check passes."
order: 27
checked: 2026-12-28
sources:
  - name: "TypeScript, Type assertions"
    url: https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#type-assertions
  - name: "Node.js, Test runner"
    url: https://nodejs.org/api/test.html
  - name: "Jest, Snapshot testing"
    url: https://jestjs.io/docs/snapshot-testing
  - name: "Playwright, Visual comparisons"
    url: https://playwright.dev/docs/test-snapshots
cases: [flaky-test-timers]
book: [54-testing-architecture]
related: [frontend/code-review-round, frontend/flaky-tests-and-ci-time]
---

## In brief

A passing build says that the checks you wrote did not fail. It does not say the change is right. A good reviewer asks what each check could see, and then looks where none of them can.

## How it works

### What each check proves

- **Types:** the code fits the shapes you declared. A type assertion is removed at compile time, so nothing checks the data that arrives.
- **Lint:** known patterns are absent.
- **Coverage:** lines ran during tests. Not that anyone checked what they returned.
- **Snapshots:** the output is the same as last time. Not that last time was right.
- **Screenshots:** pixels match at the sizes, fonts and language you captured.
- **End to end tests:** the paths you scripted worked once, with test data.

### Where to look

Try another language with longer words. Narrow the window to 320 px and raise the text size. Use only the keyboard. Press the button twice. Make the network slow, then failing. Give it no items, one item and ten thousand. Read the new dependencies.

## Where it breaks in production

- A test asserts only that nothing was thrown.
- A snapshot is updated in bulk to get the build through.
- `as` or a suppression comment hides a real type error.
- The mock answers in a shape the real API never sends.
- Coverage is a target, so tests are written to raise it.
- The layout holds in English and overflows in German.

## Trade-offs

- Stricter checks catch more and slow every change.
- Screenshots find visual faults and fail on harmless ones.
- Review time is limited: spend it on what machines cannot see, such as whether this is the right behaviour.

## Interview questions

### A change has 100% coverage. What does that tell you? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** That every line ran during the tests. It does not show that any result was checked. It also cannot test code for a case nobody wrote.

**Follow-ups**

- How would you find tests that check nothing?

**Red flags**

- Calling the change safe because of the number.

</details>

### You review a change with 40 updated snapshots. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what behaviour changed and why, read a few diffs fully, and replace broad snapshots with assertions about what matters. Jest itself asks for snapshots to be committed and reviewed like code.

**Follow-ups**

- When is a snapshot the right tool?

**Red flags**

- Approving because CI is green.

</details>

### All checks pass and the feature still breaks for users. How do you change the process? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find which question no check was asking, add the cheapest check that asks it, and keep watching after release with error reports and a fast way back. Not every miss needs a new gate.

**Follow-ups**

- How do you know a gate is worth its time?

**Red flags**

- Adding a manual sign off to everything.

</details>

## Practise

**Exercise.** A price formatter with one test. Save both files and run `node --test --experimental-test-coverage price.test.mjs`, then run `STRICT=1 node --test price.test.mjs`.

```js
// price.mjs
// Formats a price in pounds for a UK shop. Pence come in as a whole number.
export function formatPrice(pence) {
  const pounds = Math.floor(pence / 100);
  const rest = pence % 100;
  return `£${pounds}.${rest}`;
}
```

```js
// price.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice } from './price.mjs';

// Runs every line, and checks almost nothing.
test('formats a price', () => {
  assert.match(formatPrice(1999), /£/);
});

// Add this one and see what the green build was hiding.
test('keeps the zero in five pence', { skip: !process.env.STRICT }, () => {
  assert.equal(formatPrice(1005), '£10.05');
});
```

**Expected result.** The first run passes with 100% line coverage for `price.mjs`. The second fails: five pence prints as `£10.5` instead of `£10.05`. Fix it with `String(rest).padStart(2, '0')` and run both again.
