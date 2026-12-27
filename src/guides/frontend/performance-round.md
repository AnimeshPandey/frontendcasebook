---
title: "Performance round: the page feels slow"
description: "Investigate a slow page in an interview: field data before lab data, the three Core Web Vitals, percentiles, and breaking a long task so input can run."
order: 4
checked: 2026-12-27
sources:
  - name: "web.dev, Web Vitals"
    url: https://web.dev/articles/vitals
  - name: "web.dev, Interaction to Next Paint"
    url: https://web.dev/articles/inp
  - name: "web.dev, Optimize long tasks"
    url: https://web.dev/articles/optimize-long-tasks
  - name: "MDN, Scheduler yield()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield
cases: [inp-long-tasks, lcp-not-hero-image, font-loading-cls]
book: [20-web-vitals, 03-critical-rendering-path]
related: [frontend/debugging-round]
---

## In brief

"The page feels slow" is not yet a problem you can fix. Turn it into one: slow to show the content, slow to answer input, or jumping around, for which users and by how much. Then measure, change one thing and measure again.

## How it works

The three [Core Web Vitals](https://web.dev/articles/vitals) name the three complaints. A good page has Largest Contentful Paint within 2.5 seconds, Interaction to Next Paint of 200 milliseconds or less and Cumulative Layout Shift of 0.1 or less, each at the 75th percentile of page loads, looked at separately for phones and desktops.

Field data comes from real visits and tells you what hurts. Lab data comes from one controlled run and helps you find why.

For a slow interaction, [split the time in three](https://web.dev/articles/inp): the delay before your handler starts, the handlers themselves and the time until the next frame is shown. Each has a different fix. A long delay means something else was running. Long handlers mean do less, or do some of it later. A long last part means the page had too much to lay out and paint.

A task over [50 milliseconds](https://web.dev/articles/optimize-long-tasks) is a long task, and input waits behind it. When the work cannot be made smaller, give the browser a turn in the middle. [`scheduler.yield()`](https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield) does that where it exists, and it is not available in every major browser, so keep a fallback. Save as `perf.mjs`.

```js
// The value 75 of every 100 page loads are at or under.
export function percentile(values, p = 75) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil((p / 100) * sorted.length) - 1];
}

const yieldToMain = () =>
  globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));

// Do the same work, but give the browser a turn every few milliseconds.
export async function inChunks(items, work, { budgetMs = 8, now = () => performance.now(), pause = yieldToMain } = {}) {
  let deadline = now() + budgetMs;
  for (const item of items) {
    work(item);
    if (now() >= deadline) {
      await pause();
      deadline = now() + budgetMs;
    }
  }
}
```

And as `perf-demo.mjs`:

```js
import { percentile, inChunks } from './perf.mjs';

// Nine page loads from the field. Each number is the INP of one load, in milliseconds.
const inp = [40, 56, 64, 72, 80, 96, 240, 480, 610];
const average = Math.round(inp.reduce((a, b) => a + b, 0) / inp.length);
console.log('average', average, '| 75th percentile', percentile(inp));

// A fake clock: each row costs 3 ms of work.
let time = 0;
let pauses = 0;
let longest = 0;
let since = 0;
await inChunks(Array(20).fill(0), () => (time += 3), {
  now: () => time,
  pause: async () => { pauses++; longest = Math.max(longest, time - since); since = time; },
});
console.log('60 ms of work: paused', pauses, 'times, longest run', Math.max(longest, time - since), 'ms');
```

```text
average 193 | 75th percentile 240
60 ms of work: paused 6 times, longest run 9 ms
```

## Where it breaks in production

### The average hides the slow visits

In the nine page loads above, the average is 193 ms and looks fine. The 75th percentile is 240 ms and does not pass. Report the percentile, by device type.

### Fast on your laptop

A developer machine on office Wi-Fi is not the phone of the person complaining. Throttle the processor and network in the lab, and trust field data when the two disagree.

### Yielding everywhere

Each pause costs time and lets other code run, which may change the data you are working on. Yield between units that leave things consistent, and measure the total as well as the longest block.

## Trade-offs

Splitting work makes input faster and the whole job slightly slower. A worker keeps the main thread free and costs copying data back and forth. Loading less up front helps the first view and moves a wait to the first use. Say which user moment you are buying, and what you are paying with.

## Interview questions

### What are the Core Web Vitals and their targets? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** LCP for loading, 2.5 seconds or less. INP for responding to input, 200 ms or less. CLS for visual stability, 0.1 or less. All at the 75th percentile, split by phone and desktop.

**Follow-ups**

- Which can a lab test not measure well?
- What usually is the LCP element?

**Red flags**

- Quoting averages.
- Mixing up field and lab numbers.

</details>

### Typing in a filter box lags on large lists. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Record a trace and see which of the three parts is long. Usually the handler filters and renders every row on each key. Debounce or defer the filtering, render only visible rows, move heavy matching to a worker, and check the number again.

**Follow-ups**

- Where does virtualisation fail?
- Would memoising each row be enough?

**Red flags**

- Adding debounce without measuring.
- Rewriting in another framework.

</details>

### How do you stop the page getting slow again? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Budgets in the build for bytes and lab timings, field monitoring with alerts on the 75th percentile, an owner for each page, and a way to see which release moved a number.

**Follow-ups**

- What do you do when a team needs to break a budget?
- How long before field data shows a change?

**Red flags**

- A one time cleanup project.
- Budgets nobody can see until a release is blocked.

</details>

## Practise

**Exercise.** Change `inChunks` so that it also accepts an `AbortSignal`. Check it each time a pause ends and stop if it is aborted. Add the case to the demo.

**Expected result.** With the signal aborted during the second pause, only six of the twenty rows are processed, and no more work runs after that.
