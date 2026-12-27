---
title: "Experiments in the page: flicker, exposure and early stopping"
description: "Assign a version before the page is drawn, decide the sample size first, check the split, and do not stop at the first good looking result."
order: 12
checked: 2026-12-28
sources:
  - name: "Evan Miller, How Not To Run an A/B Test"
    url: https://www.evanmiller.org/how-not-to-run-an-ab-test.html
  - name: "Microsoft Research, Diagnosing Sample Ratio Mismatch"
    url: https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/
  - name: "Martin Fowler's site, Feature Toggles by Pete Hodgson"
    url: https://martinfowler.com/articles/feature-toggles.html
cases: [feature-flag-ui-flicker]
book: [51-experimentation-and-metrics, 50-feature-flags-and-rollouts]
related: [backend/experiment-assignment, frontend/analytics-you-can-trust]
---

## In brief

An experiment can lie in two ways: the page treats the groups differently in a way you did not intend, or the reading of the numbers finds a difference that is not there. Frontend engineers own most of the first and should recognise the second.

## How it works

### Assign early, and stick

Decide the version from a stable id before the first paint, on the server or at the edge when you can. A script that swaps content after load flickers and slows one group, which is itself a difference. Record the exposure when the person actually sees the thing being tested.

### Decide the sample size first

Evan Miller shows why: the usual significance number assumes you fixed the number of users in advance. If you check repeatedly and stop at the first win, the chance of a false win rises sharply. Pick the smallest change worth having, compute the sample, and wait. Or use a method built for repeated looks.

### Check the split, then read

If the groups differ from the size you asked for by more than chance would give, something is wrong. Common causes are a redirect, a crash in one version, a filter or bad bucketing. That check is run on the server, and [the backend guide on experiment assignment](/guides/backend/experiment-assignment/) does it with code.

## Where it breaks in production

- One version is slower because it loads an extra script, and the test measures speed.
- People see both versions across devices or after clearing storage.
- The new version errors in one browser, so those users never reach the exposure event.
- Twenty metrics are watched and the one that moved is announced.
- The test runs for three days and misses the weekend.

## Trade-offs

- Server assignment avoids flicker and needs the page to vary on the server. Client assignment is easy and hurts loading.
- A longer test is more trustworthy and delays the next one.
- Many tests at once use traffic well and can interact.

## Interview questions

### What is flicker and why does it matter for a test? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The old content shows, then is replaced. It annoys people and makes one group slower or jumpier, so the result measures that as well as the change.

**Follow-ups**

- How would you avoid it?

**Red flags**

- Hiding the whole page until the script arrives, without measuring the cost.

</details>

### The test is significant after two days. Ship it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Only if two days reaches the sample decided beforehand. Stopping at the first significant look makes false wins much more likely, and two days misses weekly patterns.

**Follow-ups**

- What if the business cannot wait?

**Red flags**

- Refreshing the dashboard until it turns green.

</details>

### How would you run a test on a statically hosted page without flicker? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Decide at the edge if there is one and serve the right page. If not, run a small inline script before the element is painted, keyed on a stored id, keep the difference small, and measure what the script costs in both groups. Count exposure when the element is seen.

**Follow-ups**

- What breaks if the id is cleared?

**Red flags**

- Loading a large testing script at the top of the head without measuring it.

</details>

## Practise

**Exercise.** An A/A test, where both versions are identical, run 2000 times. Save as `abtest.mjs` and run `node abtest.mjs`.

```js
// An A/A test: both versions are the same, so every "winner" is false.
let seed = 42;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

// Two proportion z test. Above 1.96 is "significant at 5%".
const z = (a, b, n) => {
  const p = (a + b) / (2 * n);
  return p === 0 || p === 1 ? 0 : Math.abs(a - b) / n / Math.sqrt((2 * p * (1 - p)) / n);
};

function run({ users, peekEvery }) {
  let a = 0, b = 0;
  for (let n = 1; n <= users; n += 1) {
    a += random() < 0.1;
    b += random() < 0.1;
    if (n % peekEvery === 0 && z(a, b, n) > 1.96) return true;
  }
  return false;
}

const rate = (peekEvery) => {
  let wins = 0;
  for (let i = 0; i < 2000; i += 1) wins += run({ users: 5000, peekEvery });
  return `${((100 * wins) / 2000).toFixed(1)}%`;
};
console.log('look once at the end:', rate(5000));
console.log('look every 500 users and stop on a win:', rate(500));
```

**Expected result.** Looking once at the end finds a false winner in 4.8% of runs, close to the 5% you signed up for. Looking every 500 users and stopping on a win finds one in 18.9%. Change `rate(500)` to `rate(100)` and about a third of the runs find a winner.
