---
title: "Releasing a backend: rolling, blue green, canary and flags"
description: "Four ways to put a new version in front of users, what each needs from your data, and how to decide whether to carry on."
order: 46
checked: 2026-12-28
sources:
  - name: "Google SRE Workbook: canarying releases"
    url: https://sre.google/workbook/canarying-releases/
  - name: "Martin Fowler: blue green deployment"
    url: https://martinfowler.com/bliki/BlueGreenDeployment.html
  - name: "Pete Hodgson: feature toggles"
    url: https://martinfowler.com/articles/feature-toggles.html
related:
  - frontend/releasing-safely
  - backend/migrations-without-downtime
  - backend/slos-and-error-budgets
  - backend/kubernetes-for-application-developers
  - backend/api-versioning-and-contracts
---

## In brief

Deploying puts code on machines. Releasing lets users reach it. Keeping the two apart is what makes a bad change cheap: you can limit who sees it and take it back quickly. The data does not go back with the code, so plan that separately.

## How it works

- **Rolling.** Replace servers a few at a time. Old and new run together for a while, so each must work with the other's data and messages.
- **Blue green.** Run two production environments. Release to the idle one, test it, then switch the router. Going back is switching again.
- **Canary.** Send a small share of traffic to the new version for a limited time, compare it with the rest, and decide whether to carry on.
- **Feature flags.** Ship the code switched off and turn it on for chosen users. A flag that hides unfinished work is meant to be short lived; a switch for turning a costly feature off may stay.

Save this as `canary.mjs`.

```js
// Compare the new version with the old one over the same minutes.
const pct = (x) => `${(x * 100).toFixed(2)}%`;
function judge(old, fresh, { minimum = 1000, times = 2, floor = 0.005 } = {}) {
  if (fresh.requests < minimum) return `wait: only ${fresh.requests} requests on the new version`;
  const before = old.errors / old.requests;
  const after = fresh.errors / fresh.requests;
  const verdict = after > Math.max(before * times, floor) ? 'roll back' : 'carry on';
  return `${verdict}: ${pct(after)} errors against ${pct(before)}`;
}
const old = { requests: 95000, errors: 95 };
console.log(judge(old, { requests: 40, errors: 4 }));
console.log(judge(old, { requests: 5000, errors: 6 }));
console.log(judge(old, { requests: 5000, errors: 90 }));
// A quiet hour for everyone: both are bad, so the new version is not the cause.
console.log(judge({ requests: 95000, errors: 4750 }, { requests: 5000, errors: 260 }));
```

It prints:

```text
wait: only 40 requests on the new version
carry on: 0.12% errors against 0.10%
roll back: 1.80% errors against 0.10%
carry on: 5.20% errors against 5.00%
```

The thresholds are made up for the example. The last line shows why you compare with the old version: both are failing, so the new one is probably not the cause. Still pause the rollout and find out why both are failing.

## Where it breaks in production

- **The database moved and the code came back.** A rollback meets a shape or a value the old code cannot read. Change schemas in steps that the previous version can live with.
- **Queued work.** A new version writes a message the old one cannot read, and the old one is still consuming.
- **A canary with no signal.** Too little traffic, or a metric that does not move for this kind of bug. Decide in advance what you watch and how much is enough.
- **Averages.** A canary that is 2% of traffic barely moves the total. Compare the two versions side by side over the same minutes.
- **Old flags.** Each one doubles the paths that can run. Give it an owner and a date to remove it.

## Trade-offs

| Way | Gain | Cost |
|---|---|---|
| Rolling | Little extra capacity | Slow to undo, mixed versions |
| Blue green | Fast switch back | Twice the environment, shared data still needs care |
| Canary | Problems reach few users | Needs good measurement and routing |
| Flags | Release without deploying | Extra code paths to test and remove |

## Interview questions

### What is the difference between deploying and releasing? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Deploying installs the new code. Releasing exposes it to users. A flag or a router lets you do one without the other.

**Follow-ups**

- How do you undo each?

**Red flags**

- Treating them as the same step

</details>

### How do you decide a canary is healthy? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Choose error rate, latency and a product signal beforehand, compare with the old version over the same time, require enough requests, and have a written rule that stops the rollout.

**Follow-ups**

- What if traffic is very low?
- Who can override the rule?

**Red flags**

- Looking at a dashboard and feeling fine

</details>

### A release renames a field in an event. Plan it. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Make readers accept both, then have writers send both or the new one once every reader is updated, wait until old messages are gone, then drop the old name. Each step can be undone.

**Follow-ups**

- What about stored events that are replayed?

**Red flags**

- One deploy that changes both sides

</details>

### When is a rollback the wrong answer? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the new version has written data the old one cannot read, or has done things in the world such as sending mail. Then turn the feature off with a flag or fix forward, and repair the data.

**Follow-ups**

- How would you know before releasing?

**Red flags**

- Assuming every change can be rolled back

</details>

## Practise

**Exercise.** In `canary.mjs`, set `minimum` to 30 and run it again. Explain the first line that changes.

**Expected result.** The first line becomes `roll back: 10.00% errors against 0.10%`. Four errors in forty requests crossed the rule. Whether forty requests are enough to act on is the decision the minimum makes for you.
