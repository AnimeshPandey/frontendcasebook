---
title: A/B tests without flicker or false winners
description: "Assigning people to variants on the server, logging who really saw what and refusing to read results when the split itself is wrong."
order: 15
checked: 2026-12-27
sources:
  - name: "Microsoft Research: Diagnosing sample ratio mismatch in A/B testing"
    url: https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/
  - name: "Node.js: crypto"
    url: https://nodejs.org/docs/latest-v24.x/api/crypto.html
  - name: "MDN: Cache-Control"
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
related:
  - backend/trustworthy-analytics-events
  - backend/api-design
---

## In brief

An experiment compares two groups that should differ only in what you changed. Many bad results come from plumbing: the groups are not alike, the same people are always in B, or some of one group is never counted.

## How it works

Assign with a hash of the experiment name and a stable id. The same person gets the same variant on every server without storing anything, and a different experiment shuffles people again. Decide on the server, so the first paint is already the right one and nothing swaps after it.

Log an exposure when the person actually gets the variant, the same way for both groups, and count people, not events. Then, before any result, check the split. If you asked for half and half and got something that chance would not produce, stop. This is a sample ratio mismatch. Microsoft reported that about 6% of its experiments had one, and it stops a result when p is below 0.0005.

Save this as `assign.mjs`:

```js
import { createHash } from 'node:crypto';

// 0 to 1, the same for the same experiment and person
export const point = (experiment, id) =>
  createHash('sha256').update(`${experiment}:${id}`).digest().readUInt32BE(0) / 2 ** 32;

export const variant = (experiment, id, share = 0.5) => (point(experiment, id) < share ? 'B' : 'A');

// chi squared against the planned split; 12.116 is p = 0.0005 with one degree of freedom
export function mismatch(a, b, share = 0.5) {
  if (a + b === 0 || share <= 0 || share >= 1) throw new RangeError('nothing to compare');
  const expectedB = (a + b) * share;
  const expectedA = a + b - expectedB;
  const chi = (a - expectedA) ** 2 / expectedA + (b - expectedB) ** 2 / expectedB;
  return { a, b, chi: Number(chi.toFixed(1)), stop: chi > 12.116 };
}
```

Save this as `assign-check.mjs`:

```js
import { variant, point, mismatch } from './assign.mjs';

const ids = Array.from({ length: 100_000 }, (_, i) => `user-${i}`);
const count = (list) => {
  const b = list.filter((id) => variant('checkout', id) === 'B').length;
  return mismatch(list.length - b, b);
};
console.log('everyone', count(ids));

// B's page is heavier and 3% of B leave before the exposure is logged
const logged = ids.filter((id) => variant('checkout', id) === 'A' || point('leaves', id) > 0.03);
console.log('logged', count(logged));

const inB = ids.filter((id) => variant('checkout', id) === 'B');
const alsoB = inB.filter((id) => variant('search', id) === 'B').length;
console.log('also B in search', `${Math.round((alsoB / inB.length) * 100)}%`);
```

It prints:

```text
everyone { a: 49853, b: 50147, chi: 0.9, stop: false }
logged { a: 49853, b: 48642, chi: 14.9, stop: true }
also B in search 50%
```

These are simulated people. At this size, losing 3% of one group is usually caught. With a few thousand people it usually is not, so passing the check does not prove the data is sound. The loss matters because those who left are not a random 3%.

A split that passes is only the start. Decide how many people you need before you begin, and which one measure decides.

## Where it breaks in production

### A cache serves one variant to everyone

A shared cache stores one response and reuses it. Mark personalised responses `private`, or make the variant part of the cache key.

### The id changes mid test

A visitor id before sign in and a user id after it can put one person in both groups. Choose the unit before you start and keep it.

### Someone peeks and stops early

Checking every day and stopping at the first good number finds winners that are not there. Fix the sample size first, or use a method built for repeated looks.

### The flag outlives the test

Old experiments leave two code paths. Give each one an owner and an end date.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Assign on the server | No flicker | Affects caching |
| Assign at the edge | No flicker and cached pages | Logic in a second place |
| Assign in the browser | Easy to add | Late swap or a hidden page while waiting |
| Stored assignment | Stays fixed when the split changes | A lookup and a table |

## Interview questions

### Why hash the experiment name with the user id? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** So one person always gets the same variant, and so a second experiment splits people independently. With only the id, the same half would be B everywhere. Raising B from 10% to 50% this way keeps the first 10% in B, but the people who move have already seen A.

**Follow-ups**

- What happens when you change the share from 10% to 50%?

**Red flags**

- A random choice on each request.

</details>

### The split is 50,000 and 48,500. Is that a problem? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Test it against the planned split. That gap is far beyond chance, so do not read the result. Look for redirects, crashes, bot filtering, caching and where exposure is logged, segment by browser and device to find it.

**Follow-ups**

- Can you fix it by removing people from the larger group?

**Red flags**

- Reading the result because the gap is under 2%.

</details>

### Two teams run experiments on checkout at once. What can go wrong? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Independent hashing keeps the groups balanced, but two changes can still interact, such as two discounts. Put clashing tests in one layer so a person joins only one, and check combined cells where interaction is plausible.

**Follow-ups**

- What does a long running holdout tell you?

**Red flags**

- Assuming independence means no interaction.

</details>

## Practise

**Exercise.** Add three variants with shares 50%, 25% and 25%, and extend `mismatch` to more than two groups.

**Expected result.** 100,000 simulated ids pass the check, and removing 5% of one small group fails it. Use the critical value for two degrees of freedom and say where you got it.
