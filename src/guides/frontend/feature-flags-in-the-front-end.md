---
title: "Feature flags in the front end: stable rollouts, safe defaults and removal"
description: "A flag separates deploying from releasing. It needs a stable way to pick users, a default that is safe when the service fails, and a date to delete it."
order: 75
checked: 2026-12-30
sources:
  - name: "Martin Fowler site: Feature Toggles, by Pete Hodgson"
    url: https://martinfowler.com/articles/feature-toggles.html
  - name: "OpenFeature specification: flag evaluation"
    url: https://openfeature.dev/specification/sections/flag-evaluation
  - name: "OpenFeature specification: evaluation context"
    url: https://openfeature.dev/specification/sections/evaluation-context
cases: [feature-flag-ui-flicker]
book: [50-feature-flags-and-rollouts, 49-deployment-skew-and-versioning]
related: [frontend/releasing-safely, frontend/server-rendering-and-hydration]
---

## In brief

A feature flag lets code reach production switched off, then turned on for some users without a new deploy. In a browser it has extra problems: the answer can arrive late, old tabs run old code, and everything you ship can be read.

## How it works

### Four kinds, with different lifetimes

The usual grouping is release flags (hide unfinished work), experiment flags (compare variants), ops flags (switch something off under load) and permissioning flags (features for some customers). Release flags should live for days or weeks. Permissioning flags can live for years and need the same care as any access rule.

### Picking the same users every time

Hash the flag name with a stable id and compare the bucket with the percentage. The same user then keeps the same answer, and raising 10 percent to 50 keeps the first group in. Including the flag name stops one unlucky group from getting every new feature. OpenFeature calls that stable id the targeting key.

### When the answer is missing

The call needs a default, and the default should be the behaviour you already trust. The OpenFeature specification requires that evaluation returns the default and does not throw when something goes wrong. A flag service that is down must not take the page with it.

### Before the first paint

If the browser fetches flags after rendering, people see the old screen and then the new one. Evaluate on the server and send the answers with the page, or hold only the part that depends on the flag, with a time limit.

## Where it breaks in production

- The page flickers from old to new on each load.
- The server and the browser evaluate separately, disagree, and hydration fails.
- A tab opened yesterday runs old code against a flag that now assumes new code.
- Unreleased feature names and code are readable in the bundle.
- A flag is reused for a second purpose and switches on something long forgotten.
- Nobody dares delete a flag that has been fully on for a year.

## Trade-offs

- Server evaluation avoids flicker and keeps rules private. It adds a dependency to the request path.
- Every flag doubles some paths. Test the combination you ship today and the one you will turn on next.
- A flag makes rollback fast. It does not undo data that the new path already wrote.

## Interview questions

### Why use a feature flag when you can just deploy? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** It separates putting code in production from showing it to people. You can turn it on for a few users, watch, and turn it off without a rollback.

**Follow-ups**

- What should happen if the flag service is down?
- Who removes the flag?

**Red flags**

- Thinks a flag replaces testing.
- Has no plan to delete it.

</details>

### A rollout at 10 percent shows some users the new page on one visit and the old on the next. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The bucket is not stable. It may be a random draw per visit, an id that changes (a cookie that is cleared, a new anonymous id after sign in), or two places evaluating with different keys. Hash the flag name with one stable id and evaluate once per request.

**Follow-ups**

- Which id do you use before sign in?
- How do you keep the answer across sign in?

**Red flags**

- Stores the answer in local storage and stops there.
- Calls it a caching problem without saying which cache.

</details>

### Can a flag keep a paid feature away from users who have not paid? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Not by itself. The browser receives the code and can flip the value. The server must check the entitlement on every request that reads or changes data. The flag only decides what is offered on screen.

**Follow-ups**

- What if the feature is purely client side?
- How do you keep the two rules from drifting?

**Red flags**

- Obfuscates the flag name.
- Checks only when the page loads.

</details>

### Your codebase has 300 flags and incidents traced to old ones. What do you change? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** Give every flag an owner, a kind and an expiry at creation. Report age and whether it is still evaluated. Make an expired release flag fail a build or open a ticket. Remove dead ones in small batches, and stop reuse by never recycling a name.

**Follow-ups**

- How do you know a flag is safe to delete?
- What would you not automate?

**Red flags**

- Deletes them all in one change.
- Adds a spreadsheet and no owner.

</details>

## Practise

**Exercise.** Predict lines 3 and 4 before you run it. Save as `rollout.mjs` and run `node rollout.mjs`.

```js
import { createHash } from 'node:crypto';

// The same user and flag always land in the same bucket, 0 to 99.
const bucket = (flag, user) => createHash('sha256').update(`${flag}:${user}`).digest().readUInt32BE(0) % 100;
const users = Array.from({ length: 1000 }, (_, i) => `user-${i}`);
const inRollout = (flag, percent) => new Set(users.filter((user) => bucket(flag, user) < percent));

const ten = inRollout('new-checkout', 10);
const fifty = inRollout('new-checkout', 50);
console.log('1. at 10%:', ten.size, 'at 50%:', fifty.size);
console.log('2. everyone at 10% is still in at 50%:', [...ten].every((user) => fifty.has(user)));

const other = inRollout('new-search', 10);
console.log('3. in both flags at 10%:', [...ten].filter((user) => other.has(user)).length);

// A flag call must never break the page: any failure gives the default.
function flag(provider, key, fallback) {
  try {
    const value = provider(key);
    return typeof value === typeof fallback ? value : fallback;
  } catch {
    return fallback;
  }
}
console.log('4.', flag(() => { throw new Error('offline'); }, 'new-checkout', false), flag(() => 'yes', 'new-checkout', false), flag(() => true, 'new-checkout', false));
```

**Expected result.** `1. at 10%: 101 at 50%: 480`, close to 100 and 500 of 1,000 users. `2. everyone at 10% is still in at 50%: true`. `3. in both flags at 10%: 13`, near the 10 you would expect if the flags are independent. Without the flag name in the hash it would be every user in the group: the same people for both flags. `4. false false true`: a thrown error and a wrong type both give the default.
