---
title: "Logs, metrics and traces: find the slow request"
description: "What each signal answers, why an average hides your worst users and how one id ties a request together."
order: 21
checked: 2026-12-28
sources:
  - name: "OpenTelemetry: Signals"
    url: https://opentelemetry.io/docs/concepts/signals/
  - name: "Google SRE Book: Service Level Objectives"
    url: https://sre.google/sre-book/service-level-objectives/
  - name: "OpenTelemetry: Sampling"
    url: https://opentelemetry.io/docs/concepts/sampling/
  - name: "Prometheus: Metric and label naming"
    url: https://prometheus.io/docs/practices/naming/
  - name: "Prometheus: Histograms and summaries"
    url: https://prometheus.io/docs/practices/histograms/
related:
  - backend/timeouts-retries-and-breakers
  - ai/latency-and-cost
  - fde/debugging-at-a-customer
---

## In brief

A user says the app is slow. A metric tells you how often and since when. A trace tells you where one slow request spent its time. A log tells you what the code saw. You need all three, joined by an id.

## How it works

| Signal | Answers | Cost grows with |
|---|---|---|
| Metric | How many, how fast, how often | The number of label combinations |
| Trace | Where did this request spend time | Requests kept |
| Log | What happened at this line | Text written |

Give every request an id at the edge, pass it to each service and put it on every log line. A trace does this with a tree of timed spans.

Averages hide the people who suffer. Look at percentiles. Multiply before you divide in the rank, or rounding in floating point picks the wrong value for some percentiles. Save this as `latency.mjs`:

```js
// Nearest rank: the smallest value with at least p percent of values at or below it.
export function percentile(values, p) {
  if (!values.length) throw new Error('no values');
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(1, Math.ceil((p * sorted.length) / 100)) - 1];
}
export const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
```

Save this as `latency-check.mjs`:

```js
import { mean, percentile } from './latency.mjs';

// 95 requests take 100 ms and 5 take 4 seconds.
const times = [...Array(95).fill(100), ...Array(5).fill(4000)];
console.log('mean', mean(times));
for (const p of [50, 95, 99]) console.log(`p${p}`, percentile(times, p));
```

It prints:

```text
mean 295
p50 100
p95 100
p99 4000
```

The mean says 295 ms, which nobody experienced. Even the 95th percentile looks fine here. One request in twenty took four seconds.

## Where it breaks in production

### A label with too many values

A user id as a metric label makes one series per user. Keep ids in logs and traces.

### Averaging percentiles

The p99 of ten servers is not the mean of their p99s. Combine the underlying counts.

### The trace stops at the queue

The id is not copied into the job, so the slow half is invisible.

### Secrets in logs

Tokens and personal data are copied to a system more people can read. Log what you need by name.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Keep every trace | Nothing missed | Storage |
| Sample at the start | Cheap and simple | May drop the rare slow one |
| Sample after it ends | Keeps errors and slow ones | Must hold spans until it decides |
| Structured logs | Searchable | More care when writing |

## Interview questions

### A page is slow for some users. Where do you start? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find who and since when from metrics, open a slow trace to see where time goes, then read the logs for that request id.

**Follow-ups**

- What if there is no trace?

**Red flags**

- Reading logs from the start of the day.

</details>

### What would you measure for an API? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Request rate, error rate and latency percentiles per route, plus how full the limited things are, such as connection pools and queues.

**Follow-ups**

- How do you count a request that timed out?

**Red flags**

- Only server CPU.

</details>

### Your observability bill doubled. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find the largest source, usually a noisy log line or a label with many values, cut it, sample traces with errors and slow ones kept and set a budget per service with an owner.

**Follow-ups**

- What question could you no longer answer after the cut?

**Red flags**

- Turning tracing off.

</details>

## Practise

**Exercise.** Write `merge(countsA, countsB)` for latency histograms with the same buckets, and read a percentile from the merged counts.

**Expected result.** The merged percentile matches one computed from all the raw values to within a bucket. Give the two servers different speeds and traffic. Then it differs from the average of their two percentiles.
