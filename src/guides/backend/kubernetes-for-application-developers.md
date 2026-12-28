---
title: "Kubernetes for application developers"
description: "What the platform does to your process: rolling updates, the three probes, memory and CPU limits, and why a liveness check can take a service down."
order: 42
checked: 2026-12-28
sources:
  - name: "Kubernetes: Deployments"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
  - name: "Kubernetes: liveness, readiness and startup probes"
    url: https://kubernetes.io/docs/concepts/workloads/pods/probes/
  - name: "Kubernetes: resources for Pods and containers"
    url: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
related:
  - backend/containers-and-health-checks
  - backend/node-graceful-shutdown
  - backend/migrations-without-downtime
---

## In brief

You describe how many copies of your container should run, and the platform keeps it so. To do that it starts, checks, restarts and stops your process. Your application has to take part: say when it is ready, stop cleanly and fit inside its limits.

## How it works

- **Deployment.** Keeps a number of copies and replaces them a few at a time. `maxSurge` and `maxUnavailable` set how many extra and how few.
- **Readiness.** Whether to send traffic. A failing copy is taken out and left running.
- **Liveness.** Whether to restart. The failing container is killed and restarted.
- **Startup.** Holds the other checks back while a slow application starts.
- **Requests and limits.** The request is used to place the pod. Over the CPU limit a container is slowed down, and over the memory limit it can be killed for being out of memory.

Save this as `probes.mjs`.

```js
// The database is down for 60 seconds. Three copies are checked every 10 seconds.
const dbDown = (second) => second >= 30 && second < 90;

function run({ livenessChecksDb, failuresToRestart = 3, copies = 3 }) {
  let failures = 0;
  let restarts = 0;
  let notReady = 0;
  for (let second = 0; second < 120; second += 10) {
    // Readiness takes a copy out of traffic. Liveness restarts it.
    if (dbDown(second)) notReady += 10;
    if (livenessChecksDb && dbDown(second)) {
      failures += 1;
      if (failures === failuresToRestart) {
        restarts += copies;
        failures = 0;
      }
    } else {
      failures = 0;
    }
  }
  return `${restarts} restarts, out of traffic for ${notReady} seconds`;
}

console.log(`liveness asks the database: ${run({ livenessChecksDb: true })}`);
console.log(`liveness asks only the process: ${run({ livenessChecksDb: false })}`);
```

It prints:

```text
liveness asks the database: 6 restarts, out of traffic for 60 seconds
liveness asks only the process: 0 restarts, out of traffic for 60 seconds
```

Both versions were out of traffic for the same time. Only the one that asked the database in its liveness check also restarted everything, twice. Readiness here still removed every copy at once, so think before a shared database goes into that check too.

## Where it breaks in production

- **Liveness that checks a database.** The database slows and every copy restarts, adding load while it recovers. The documentation warns that a wrong liveness probe can cause failures that cascade.
- **No readiness check.** Traffic arrives before the application can answer.
- **A limit set by guess.** Memory too low kills under load. CPU too low shows up as latency.
- **Ignoring the stop signal.** Work in flight is cut off during every deploy. See [graceful shutdown](/guides/backend/node-graceful-shutdown/).
- **Two versions at once.** A rolling update runs old and new code together against one database.

## Trade-offs

| Setting | Gain | Cost |
|---|---|---|
| More surge | Faster rollout, no lost capacity | Needs spare room and database connections |
| Strict liveness | Recovers stuck processes | Restarts healthy ones by mistake |
| High memory limit | Fewer kills | The node can run short of memory, and leaks hide longer |
| No CPU limit | No slowing down | Speed depends on spare CPU. When it is scarce, requests set each share |

## Interview questions

### What is the difference between readiness and liveness? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Readiness controls whether traffic is sent. Liveness controls whether the container is restarted.

**Follow-ups**

- Which should check the database?

**Red flags**

- Treating them as one health endpoint.

</details>

### Pods restart every few hours. How do you find why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Read the last state of the container and the events. Out of memory and a failed liveness probe look different. Then look at memory over time and the probe settings.

**Follow-ups**

- It says out of memory but the heap looks small.

**Red flags**

- Raising limits without reading the reason.

</details>

### A rolling update causes errors for a minute. Why might that be? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Traffic to copies that are not ready, copies stopping before they are removed from traffic, requests cut off on shutdown, or old and new code disagreeing about the database.

**Follow-ups**

- How would you prove which?

**Red flags**

- Deploying at night as the only fix.

</details>

### What should health checks check across many services? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Liveness only what a restart can fix. Readiness what this copy needs to serve, with care that a shared dependency does not remove every copy at once. Alert on dependencies separately.

**Follow-ups**

- Every copy goes unready together.

**Red flags**

- A deep check of every dependency in every probe.

</details>

## Practise

**Exercise.** In `probes.mjs`, set `failuresToRestart` to 10 and predict the number of restarts.

**Expected result.** None, because the outage gives only six failed checks. A longer outage would restart every copy again, so the real fix is to leave the database out of the liveness check.
