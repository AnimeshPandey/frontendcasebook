---
title: "Alerts for a frontend: error budgets and burn rate"
description: "Decide how much failure is acceptable, then wake someone only when it is being used up quickly. Burn rate alerts for page loads, with code to run."
order: 8
checked: 2026-12-28
sources:
  - name: "Google SRE Workbook, Alerting on SLOs"
    url: https://sre.google/workbook/alerting-on-slos/
  - name: "Google SRE Book, Service Level Objectives"
    url: https://sre.google/sre-book/service-level-objectives/
  - name: "Sentry, Release Health"
    url: https://docs.sentry.io/product/releases/health/
cases: [deploy-skew-chunk-404]
book: [56-slos-and-error-budgets, 52-frontend-observability]
related: [frontend/releasing-safely, frontend/production-debugging]
---

## In brief

"Alert when errors are above 1%" pages people for a blip and stays quiet through a slow leak. Set a target first, such as 99.9% of page loads without an error. What is left, 0.1%, is the error budget. Alert on how fast the budget is being spent.

## How it works

### Choose what counts

Pick events a person feels, and count good ones over all of them: page loads that reach their main content, checkouts that finish, clicks answered in time. A raw count of JavaScript errors mixes a broken checkout with a browser extension throwing on every page.

### Burn rate

A burn rate of 1 spends the whole budget in exactly the period of the target. With a 99.9% target over 30 days, a steady 0.1% error ratio is a burn rate of 1. An error ratio of 1.44% is 14.4.

The SRE Workbook suggests these as starting points:

| Budget spent | In | Burn rate | Action |
|---|---|---|---|
| 2% | 1 hour | 14.4 | page |
| 5% | 6 hours | 6 | page |
| 10% | 3 days | 1 | ticket |

### Two windows

A long window alone keeps firing long after the problem is fixed. Require a short window, about a twelfth of the long one, to be over the same threshold. The alert then stops soon after the errors stop.

## Where it breaks in production

- Little traffic. At night, three failed loads out of twenty look like an outage. Set a minimum number of events before a rule can fire.
- The collector is down or blocked, so the ratio looks perfect. Alert when events stop arriving.
- Errors from extensions and old browsers you do not support eat the budget.
- A release is bad for one browser only, and the total hides it. Split the ratio by release and browser family.
- Nobody agreed what happens when the budget is gone, so the alert changes nothing.

## Trade-offs

- A higher target means earlier alerts and more of them. Pick what users need, not what sounds good.
- Sampling lowers cost and makes small ratios noisy. Keep every error from the flows that matter.
- Errors are easy to count. Slowness and wrong results matter as much and need their own measures.
- An alert per release catches bad deploys early. It needs the release id on every event.

## Interview questions

### Your error dashboard is flat at zero. Are you pleased? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check that data is arriving first. A content blocker rule, a changed endpoint or a script that fails before the reporter starts all look like zero errors.

**Follow-ups**

- How would you notice that reporting stopped?

**Red flags**

- Taking silence as proof that it works.

</details>

### Why not alert on a fixed error percentage? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The threshold has no link to how much failure is acceptable. A short spike pages someone although it costs little, and a small steady rate under the line can use up the month unseen. Burn rate ties the alert to the budget.

**Follow-ups**

- What is the short window for?
- What happens to these rules at three in the morning with little traffic?

**Red flags**

- Paging on every new error message.

</details>

### How would you set targets for a product with a checkout and a help centre? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Treat them separately. Give the checkout its own good and total events and a tighter target, and give the help centre a looser one that opens tickets. Agree with the product owner what stops when a budget is gone.

**Follow-ups**

- Who decides the target?
- What do you do when one browser is far worse than the rest?

**Red flags**

- One number for the whole site.
- A target of 100%.

</details>

## Practise

**Exercise.** The three rules as a function, with four made up days. Save as `burn.mjs` and run `node burn.mjs`. Then change the last five minutes of the second day to `0.02`.

```js
// Page or ticket? Thresholds from the Google SRE Workbook, for one SLO.
const slo = 0.999; // 99.9% of page loads end without an error
const budget = 1 - slo;

const rules = [
  { long: '1h', short: '5m', burn: 14.4, action: 'page' },
  { long: '6h', short: '30m', burn: 6, action: 'page' },
  { long: '3d', short: '6h', burn: 1, action: 'ticket' },
];

export function decide(errorRatio) {
  const hit = rules.find(
    (r) => errorRatio[r.long] > r.burn * budget && errorRatio[r.short] > r.burn * budget,
  );
  return hit ? `${hit.action} (${hit.long} and ${hit.short} above ${hit.burn}x)` : 'nothing';
}

const scenarios = {
  'bad release, still failing': { '5m': 0.05, '30m': 0.05, '1h': 0.03, '6h': 0.006, '3d': 0.0009 },
  'bad release, already rolled back': { '5m': 0.0002, '30m': 0.01, '1h': 0.03, '6h': 0.0055, '3d': 0.0009 },
  'slow leak': { '5m': 0.0015, '30m': 0.0015, '1h': 0.0015, '6h': 0.0015, '3d': 0.0015 },
  'normal day': { '5m': 0.0004, '30m': 0.0004, '1h': 0.0004, '6h': 0.0004, '3d': 0.0004 },
};

for (const [name, ratios] of Object.entries(scenarios)) console.log(`${name}: ${decide(ratios)}`);
```

**Expected result.** It prints page, nothing, ticket and nothing, in that order. The second day is the interesting one: the last hour is bad and the last five minutes are fine, so no one is woken. After your change the same day prints page.
