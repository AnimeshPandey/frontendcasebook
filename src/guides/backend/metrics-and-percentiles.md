---
title: "Latency percentiles and histograms"
description: "Measure latency honestly: why averages hide slow requests, why percentiles cannot be averaged, histogram buckets and label cardinality."
order: 54
checked: 2026-12-28
sources:
  - name: "Prometheus: histograms and summaries"
    url: https://prometheus.io/docs/practices/histograms/
  - name: "Prometheus: metric and label naming"
    url: https://prometheus.io/docs/practices/naming/
related:
  - backend/logs-metrics-traces
  - backend/slos-and-error-budgets
  - backend/incidents
---

## In brief

The 99th percentile is the value that 99 in 100 requests stay under. It describes the slow tail that an average hides. It cannot be combined by averaging, which is where many dashboards go wrong.

## How it works

- **Record a histogram:** counts of requests at or under a set of bounds.
- **Merge by adding counts** across servers and time, then estimate the percentile.
- **The estimate is only as fine as the buckets.** Put a bound at your target, so "under 300 ms" is exact.
- **Do not average percentiles.** Prometheus calls averaging precomputed quantiles statistically nonsensical.
- **Keep labels few.** Every new label value is a new series, so never label by user or request id.
- **Count errors apart.** A fast failure flatters latency.

Save this as `percentiles.mjs`.

```js
// Why you cannot average percentiles. Latencies in milliseconds, all made up.
const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.ceil((p * values.length) / 100) - 1];
const fast = (n) => Array.from({ length: n }, (_, i) => 50 + (i % 100));
const slow = (n) => Array.from({ length: n }, () => 3000);

const bounds = [100, 200, 500, 1000, 5000];
const histogram = (values) => bounds.map((bound) => values.filter((v) => v <= bound).length);
const add = (a, b) => a.map((n, i) => n + b[i]);
const atMost = (counts, total, p) => bounds[counts.findIndex((n) => n >= Math.ceil((p * total) / 100))];

for (const slowOnes of [10, 20]) {
  const a = fast(1000 - slowOnes);
  const b = slow(slowOnes);
  const averaged = (percentile(a, 99) + percentile(b, 99)) / 2;
  const truth = percentile([...a, ...b], 99);
  const merged = add(histogram(a), histogram(b));
  console.log(`${slowOnes} slow requests: average of p99s ${averaged}, real p99 ${truth}, from merged buckets at most ${atMost(merged, 1000, 99)}`);
}
```

It prints:

```text
10 slow requests: average of p99s 1574, real p99 149, from merged buckets at most 200
20 slow requests: average of p99s 1574, real p99 3000, from merged buckets at most 5000
```



## Where it breaks in production

- **Averaged p99s** on a dashboard that looks healthy.
- **Buckets too coarse** to tell 200 ms from 5 seconds.
- **Too few requests,** where the p99 is one unlucky call.
- **A user id label** that multiplies series until the metrics store struggles.
- **Timing only inside the handler,** missing time spent waiting to start.
- **Timeouts left out** of the data, which removes the slowest requests.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Average | Cheap, adds up | Hides the tail |
| Percentile per server | Precise there | Cannot be combined |
| Histogram | Combines, any percentile later | Accuracy depends on buckets |
| Raw logs | Exact and searchable | Storage and query cost |

## Interview questions

### Why not alert on average latency? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A small share of very slow requests barely moves it, yet they are what users complain about. Alert on the share of requests slower than a target, or a high percentile with enough traffic.

**Follow-ups**

- Which percentile?
- What if traffic is low?

**Red flags**

- Saying the average is fine
- No link to users

</details>

### Each of ten servers reports its p99. How do you get the overall p99? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** You cannot from those numbers. Each server has to export histogram counts, which you add before estimating, or you compute from raw requests.

**Follow-ups**

- What about a weighted average?
- How do you pick buckets?

**Red flags**

- Averaging them
- Taking the median of the p99s as exact

</details>

### Memory in the metrics system is exploding. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Likely a label with unbounded values, such as a user id or a raw path. Find the metric with the most series, remove or group the label, and keep detail in logs or traces.

**Follow-ups**

- How do you find it?
- How do you stop it happening again?

**Red flags**

- Adding memory only
- No idea what a series is

</details>

## Practise

**Exercise.** In `percentiles.mjs`, change the bounds to `[100, 5000]`.

**Expected result.** Both runs now say "at most 5000", though one real p99 is 149. With coarse buckets the histogram cannot tell the two cases apart.
