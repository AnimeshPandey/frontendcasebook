---
title: "Releasing safely: flags, rollouts and rollback"
description: "Ship code dark, turn it on for a slice, and get back quickly when it is wrong. Covers the browser's own problem: tabs that still run the old build."
order: 7
checked: 2026-12-28
sources:
  - name: "Martin Fowler's site, Feature Toggles by Pete Hodgson"
    url: https://martinfowler.com/articles/feature-toggles.html
  - name: "OpenFeature specification, flag evaluation"
    url: https://openfeature.dev/specification/sections/flag-evaluation
  - name: "Vite, Building for Production, load error handling"
    url: https://vite.dev/guide/build
  - name: "Vercel, Skew Protection"
    url: https://vercel.com/docs/skew-protection
cases: [deploy-skew-chunk-404, feature-flag-ui-flicker]
book: [50-feature-flags-and-rollouts, 49-deployment-skew-and-versioning]
related: [frontend/production-debugging, frontend/alerts-and-error-budgets]
---

## In brief

A deploy puts code on servers. A release lets people use it. Keep the two apart with a flag, turn the flag up in steps, and know before you start what you will look at and how you will turn it off.

## How it works

### Flags

Pete Hodgson's article sorts flags into four kinds. Release flags hide work that is not finished. Experiment flags split users for a test. Ops flags turn a feature down under load. Permission flags give some users more than others. The first two should be short lived; decide who removes them when you add them.

Every flag read needs a default for when the flag service does not answer. The OpenFeature specification makes the default a required argument for this reason. Choose the old behaviour as the default.

### Turning it up in steps

A rollout by percentage must be sticky: the same person sees the same thing on every page and tomorrow. Hash the flag name with a stable user id and compare the result with the percentage. Raising the number then only adds people.

### Rollback

Turning a flag off is the fastest rollback, because nothing is built. It works only if the old code still runs, so do not delete the old path in the same release. Redeploying the previous build is the other way, and it needs that build to still exist.

A rollback does not undo data. If the new form wrote a new shape, the old code must be able to read it, or the writes need a fix.

### The browser keeps the old build

A tab opened this morning runs this morning's code against this afternoon's servers. Two things break. A lazy loaded file can be gone, so keep old files for a while, or handle the load error and reload. Vite fires `vite:preloadError` for this. And an old request body can meet a new API, so servers have to accept the previous shape until old tabs have left. Some hosts can send a tab's requests back to the build that served it. Check which requests this covers.

## Where it breaks in production

- The flag is read on the server and again in the browser, and they differ. The page renders one version and swaps to the other.
- The default is "on", so an outage of the flag service releases the feature.
- The hash uses a session id, and a person flips between versions.
- A flag from last year is still in the code and nobody dares remove it.
- The rollback works for code and not for the data the new code wrote.

## Trade-offs

- A flag costs a branch in the code and two cases to test. It buys a way back without a build.
- Reading flags on the server avoids flicker and can make pages harder to cache. Reading them in the browser is cache friendly and needs a placeholder.
- A slow rollout finds rare faults and delays the release. Pick the steps from how much traffic you need to see a fault at all.
- Test the settings you expect in production and the fallback with the new flags off. Testing every combination is rarely possible.

## Interview questions

### Users report a blank screen right after each deploy. What is likely? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Open tabs ask for files that the deploy removed. Keep previous files available, catch the dynamic import failure and reload once, and serve the HTML with `no-cache` so a reload gets the new file names.

**Follow-ups**

- How do you stop a reload loop?
- How would you confirm this from error reports?

**Red flags**

- Asking users to clear their cache.
- Reloading on every error.

</details>

### How would you release a rebuilt checkout? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Put it behind a flag with the old path kept. Turn it on for the team, then a small percentage by user id, and watch completed orders, errors and timing for both groups. Raise it in steps with a written rule for turning it off. Remove the flag and the old path after a quiet period.

**Follow-ups**

- Where is the flag read, and what does the page show before it is known?
- Who removes the flag?

**Red flags**

- Only checking that there are no errors.
- Deleting the old path in the same release.

</details>

### What can a flag rollback not fix? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Anything already stored or sent: rows in the new format, emails, payments, and values saved in the browser. Plan how old code reads new data before the release.

**Follow-ups**

- The new version saved drafts in a new shape. What happens on rollback?
- When is rolling forward safer?

**Red flags**

- Saying a rollback makes it as if nothing happened.

</details>

## Practise

**Exercise.** A sticky percentage rollout in Node, with no packages. Save as `rollout.mjs` and run `node rollout.mjs`. Then replace the user id in `bucket` with `Math.random()` and run it again.

```js
import { createHash } from 'node:crypto';

// Same user and flag always give the same number from 0 to 99.
const bucket = (flag, user) =>
  createHash('sha256').update(`${flag}:${user}`).digest().readUInt32BE(0) % 100;

export const isOn = (flag, user, percent) => bucket(flag, user) < percent;

const users = Array.from({ length: 10000 }, (_, i) => `user-${i}`);
const on = (percent) => users.filter((u) => isOn('new-checkout', u, percent));

const at10 = on(10);
const at50 = new Set(on(50));
console.log(`10%: ${at10.length} of ${users.length}`);
console.log(`50%: ${at50.size} of ${users.length}`);
console.log(`kept from 10% to 50%: ${at10.every((u) => at50.has(u))}`);
console.log(`0%: ${on(0).length}`);
```

**Expected result.** The first run keeps everyone who had the feature at 10% when it goes to 50%, so the third line is `kept from 10% to 50%: true`, and 0% prints `0`. With a random number per call that line turns `false`: people would flip between versions.
