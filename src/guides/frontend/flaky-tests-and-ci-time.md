---
title: "Flaky tests and slow CI"
description: "Why a suite that fails now and then stops being believed, how to find the cause, and how to keep the wait short without deleting tests."
order: 16
checked: 2026-12-28
sources:
  - name: "Playwright, Retries"
    url: https://playwright.dev/docs/test-retries
  - name: "Playwright, Best practices"
    url: https://playwright.dev/docs/best-practices
  - name: "Playwright, Sharding"
    url: https://playwright.dev/docs/test-sharding
  - name: "Playwright, Trace viewer"
    url: https://playwright.dev/docs/trace-viewer-intro
cases: [flaky-test-timers]
book: [54-testing-architecture]
related: [frontend/releasing-safely, frontend/debugging-round]
---

## In brief

A flaky test passes and fails on the same code. Each one is small and together they make red mean nothing, so real failures get rerun until they pass. Treat flakiness as a bug with an owner.

## How it works

### Why it adds up

A run is green only if every test passes. With 200 tests that each fail 0.5% of the time, about 37% of runs are fully green.

### Common causes

Waiting for a fixed time instead of for the thing. Tests that share data, ports or storage. Real clocks, random values and third party services. Order: one test leaving state for the next.

### Finding one

Run it many times, alone and with others. Keep a trace of the failing run: it has the DOM, network and console at each step. Use assertions that retry until true, and control the clock and the network where they are not what you are testing.

### Keeping CI fast

Split the suite into shards that run in parallel and merge the reports. Cache dependencies. Move checks that need no browser out of the browser. Measure the slowest tests before optimising anything.

## Where it breaks in production

- Retries turn a real race in the product into a green build. Watch the tests marked flaky, not only the failed ones.
- A skipped flaky test stays skipped for a year.
- Shards share one test account and interfere.
- The suite is slow, so people merge without waiting.
- A screenshot test fails on every font or browser update.

## Trade-offs

- Retries keep people moving and hide problems. Use few, report them and fix the top ones.
- More shards shorten the wait and use more machine minutes.
- End to end tests give the most confidence per test and are the slowest and flakiest. Keep them for the journeys that matter.

## Interview questions

### Why is waiting two seconds in a test a problem? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** On a slow machine two seconds may not be enough, and on a fast one it wastes time every run. Wait for the condition you care about, with an assertion that retries.

**Follow-ups**

- When is controlling the clock better?

**Red flags**

- Raising the sleep until it passes.

</details>

### A test fails once in fifty runs, only in CI. How do you approach it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Get a trace or logs from the failing run, then run that test many times with fewer workers and with the full set, to separate a race from shared state. Change one thing at a time and prove the fix by the same repetition.

**Follow-ups**

- What if the product has the race?

**Red flags**

- Adding retries and closing the ticket.

</details>

### CI takes 45 minutes and nobody trusts it. What is your plan? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Measure time and flake rate per test, shard what is independent, move what needs no browser, quarantine flaky tests with an owner and a date, and make a green run the only way to merge once it can be believed.

**Follow-ups**

- How do you know it worked?

**Red flags**

- Deleting tests to save time without saying what is no longer covered.

</details>

## Practise

**Exercise.** The same check written two ways, run 200 times. Save as `flake.mjs` and run `node flake.mjs`.

```js
// The same check written two ways, each run 200 times.
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let seed = 7;
const jitter = () => 1 + ((seed = (seed * 48271) % 2147483647) % 10); // 1 to 10 ms

const save = (store) => wait(jitter()).then(() => { store.saved = true; });

const sleepThenCheck = async () => { const store = {}; save(store); await wait(6); return store.saved === true; };
const waitForTheThing = async () => { const store = {}; await save(store); return store.saved === true; };

for (const [name, check] of [['sleep then check', sleepThenCheck], ['await the save', waitForTheThing]]) {
  const results = await Promise.all(Array.from({ length: 200 }, check));
  console.log(`${name}: ${results.filter((ok) => !ok).length} failures in 200`);
}

// A suite is green only if every test passes.
const green = (tests, flakeRate) => `${(100 * (1 - flakeRate) ** tests).toFixed(0)}%`;
console.log('200 tests that each fail 0.5% of the time, green runs:', green(200, 0.005));
```

**Expected result.** Sleeping then checking fails 85 times in 200 and awaiting the save fails none. The last line prints 37%. Raise the sleep to 11 and the failures vanish, until the day the work takes longer.
