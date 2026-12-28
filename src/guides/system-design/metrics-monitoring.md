---
title: "Design a metrics system"
description: "Collect and query numbers from a fleet: counters that restart, label cardinality, downsampling and alerting."
order: 20
checked: 2026-12-29
sources:
  - name: "Prometheus: metric types"
    url: https://prometheus.io/docs/concepts/metric_types/
  - name: "Prometheus: query functions"
    url: https://prometheus.io/docs/prometheus/latest/querying/functions/
  - name: "Prometheus: metric and label naming"
    url: https://prometheus.io/docs/practices/naming/
  - name: "Prometheus: configuration, relabeling"
    url: https://prometheus.io/docs/prometheus/latest/configuration/configuration/
  - name: "Prometheus: instrumentation"
    url: https://prometheus.io/docs/practices/instrumentation/
  - name: "Prometheus: when to use the Pushgateway"
    url: https://prometheus.io/docs/practices/pushing/
related:
  - backend/metrics-and-percentiles
  - backend/logs-metrics-traces
  - backend/slos-and-error-budgets
---

## In brief

A metrics system gathers numbers from many processes, stores them as series over time, and answers graphs and alerts. A series is one metric name with one combination of label values.

Interviewers ask you to build a small one. The points that separate answers are how counters survive restarts, why labels can destroy the store, and what happens to old data.

## How it works

- **Collection.** Either the system pulls from each process on a schedule, or processes push. Pulling tells you when a target is silent. Pushing suits short lived jobs.
- **Counters.** A counter only goes up, except when its process restarts and it starts again from zero. Queries must allow for that, or a deploy looks like negative traffic.
- **Storage.** Each series is a stream of time and value pairs, which compresses well. The cost follows the number of series more than the number of samples.
- **Downsampling.** Recent data at full detail, older data summarised. Keep enough to recompute what you show, such as sums and counts, not only averages.
- **Alerting.** A rule is a query with a threshold that must hold for a while, so that one bad sample does not wake anyone.

Save this as `counter.mjs`.

```js
// Scrapes of a request counter every 15 seconds. The process restarted before the fourth one.
const samples = [100, 160, 220, 10, 70];
const seconds = (samples.length - 1) * 15;

const naive = (samples.at(-1) - samples[0]) / seconds;

let increase = 0;
for (let i = 1; i < samples.length; i++) {
  // A counter only goes down when it restarted from zero, so all of the new value is new.
  increase += samples[i] >= samples[i - 1] ? samples[i] - samples[i - 1] : samples[i];
}

console.log('last minus first:', naive.toFixed(2), 'per second');
console.log('reset aware:     ', (increase / seconds).toFixed(2), 'per second');

const series = (labels) => Object.values(labels).reduce((a, b) => a * b, 1);
console.log('series with method, status, route:', series({ method: 4, status: 5, route: 50 }));
console.log('and then a user id label:         ', series({ method: 4, status: 5, route: 50, user: 100_000 }));
```

It prints:

```text
last minus first: -0.50 per second
reset aware:      3.17 per second
series with method, status, route: 1000
and then a user id label:          100000000
```

Last minus first gives a negative rate. Counting the value after the restart as new gives a lower bound, which is the most these values can say. The last two lines are why a single label can matter more than any traffic growth.

## Where it breaks in production

- **A label with unbounded values.** A user id or a full URL creates a series for every value. Memory runs out and the queries everyone needs stop answering.
- **Averaging percentiles.** The average of each server's 99th percentile is not the fleet's. Store histograms and combine those.
- **Restarts inside one interval.** If a counter restarts and climbs past its old value between two scrapes, the sample values alone cannot show the restart.
- **Monitoring that shares the failure.** A monitoring system in the same cluster goes down with what it watches. Something outside has to notice that it is silent.
- **Alerts on causes.** Paging on high CPU wakes people for nothing. Page on what users feel, and keep causes for the investigation.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Pull | Silent targets are visible; one place decides the rate | The collector must find and reach every target |
| Push | Works behind firewalls and for short jobs | A dead sender looks like a quiet one |
| Metrics | Cheap, fast to query and alert on | No detail about a single request |
| Logs or traces | Every detail | Cost grows with traffic |

High cardinality questions, such as which customer saw the errors, belong in logs or traces. Metrics tell you that something is wrong and how much.

## Interview questions

### Why can a request counter go down, and what does your query do then? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The process restarted. A rate function treats a drop as a reset and counts the new value as new. It is why you take the rate of each process first and add the results afterwards.

**Follow-ups**

- Why add rates and not counters?
- What is lost if it restarts twice between scrapes?

**Red flags**

- Subtracts the first value from the last.
- Uses a gauge for a total.

</details>

### A team added a customer id label and the monitoring is falling over. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Stop the bleeding by dropping the affected metric at collection, then remove the label in the code. Dropping only the label at collection leaves series that collide. Then I explain series multiplication. If they need per customer numbers, I offer logs, traces or an analytics store, or a bounded label such as plan tier.

**Follow-ups**

- How would you stop this happening again?
- How do you estimate the series count before shipping?

**Red flags**

- Buys a bigger server and keeps the label.
- Cannot say why one label is so expensive.

</details>

### Design metrics for ten thousand instances. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Estimate series and samples first. Collectors are sharded by target, each with a replica, writing to long term storage that downsamples. Queries go through a layer that merges replicas and shards. Recording rules precompute the expensive graphs. Limits per team on series protect the whole, and an outside check watches the watcher.

**Follow-ups**

- What do you do when one collector shard is far hotter than the rest?
- What retention do you offer, at what detail?

**Red flags**

- One server and one database table.
- No limit on what a team can emit.

</details>

## Practise

**Exercise.** In the sample, replace the samples with `[100, 160, 220, 230, 290]` and suppose the process still restarted before the 230. What does the calculation report, and what is true?

**Expected result.** It reports 3.17 per second, as before. In truth the counter rose by 230 after the restart, which makes at least 6.83 per second. The values alone cannot show the restart.
