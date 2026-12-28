---
title: "SLOs and error budgets: decide when to wake someone"
description: "Pick a target for what users notice, turn it into a budget and alert on how fast the budget burns."
order: 22
checked: 2026-12-28
sources:
  - name: "Google SRE Book: Service Level Objectives"
    url: https://sre.google/sre-book/service-level-objectives/
  - name: "Google SRE Workbook: Alerting on SLOs"
    url: https://sre.google/workbook/alerting-on-slos/
related:
  - backend/logs-metrics-traces
  - backend/incidents
  - ai/evals
  - frontend/alerts-and-error-budgets
---

## In brief

"Is the service fine?" needs a number agreed in advance. A service level indicator measures something users notice, an objective is the target and the error budget is how much failure the target allows.

## How it works

With a target of 99.9 percent of requests succeeding over 30 days, one request in a thousand may fail. That allowance is the budget. Burn rate is how fast you are using it: at 1 it lasts exactly the window.

Save this as `budget.mjs`:

```js
export const burnRate = (bad, total, target) => (total === 0 ? 0 : bad / total / (1 - target));

// Page only when a long and a short window both burn fast, so the alert also stops soon.
export const shouldPage = (long, short, target, threshold = 14.4) =>
  burnRate(long.bad, long.total, target) > threshold && burnRate(short.bad, short.total, target) > threshold;
```

Save this as `budget-check.mjs`:

```js
import { burnRate, shouldPage } from './budget.mjs';

const target = 0.999;
console.log(burnRate(20, 1000, target).toFixed(1));
const hour = { bad: 2000, total: 100_000 };
console.log(shouldPage(hour, { bad: 180, total: 8000 }, target));
console.log(shouldPage(hour, { bad: 1, total: 8000 }, target)); // already recovered
```

It prints:

```text
20.0
true
false
```

The workbook suggests paging when 2 percent of a 30 day budget goes in one hour, which is a burn rate of 14.4, and a short window one twelfth as long, five minutes here. It also suggests paging when 5 percent goes in six hours, a burn rate of 6. For slow leaks it suggests a ticket when 10 percent goes in three days.

## Where it breaks in production

### A target of 100 percent

No change is ever safe and the budget is always spent.

### Measuring the server, not the user

The server answered in time while the page never became usable.

### Little traffic

At night one failure of three requests looks like a disaster. Require a minimum count, or widen the window.

### Nothing happens when it runs out

Agree beforehand what stops: risky releases wait and reliability work goes first.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Higher target | Happier users, maybe | Much more work and slower change |
| Alert on any error | Nothing missed | People stop reading alerts |
| Alert on burn rate | Pages that matter | Slower to see tiny leaks |
| One target for everything | Simple | Checkout and reports are not equal |

## Interview questions

### What is the difference between an SLO and an SLA? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An objective is your own target. An agreement is a promise to a customer with consequences if it is missed, so the objective is usually stricter.

**Follow-ups**

- Why keep a gap between them?

**Red flags**

- Using the words as one.

</details>

### Choose indicators for a search box. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The share of searches that return results without error, and the share that answer within a time that feels immediate, measured from the browser where possible.

**Follow-ups**

- Is an empty result a failure?

**Red flags**

- Server memory.

</details>

### The team always spends its budget in the first week. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check the target is one users need, find what spends it, usually releases or one dependency, change the release process and agree with product what waits while the budget is empty.

**Follow-ups**

- When would you lower the target?

**Red flags**

- Muting the alert.

</details>

## Practise

**Exercise.** Add a slow burn rule that opens a ticket at a burn rate above 1 over three days, and require at least 100 requests before any rule fires.

**Expected result.** A small steady error rate of 0.2 percent opens a ticket and never pages.
