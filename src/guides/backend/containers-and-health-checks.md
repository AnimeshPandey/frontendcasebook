---
title: "Containers and health checks: deploy without dropping requests"
description: "Small images, what liveness and readiness mean and the order of events when a pod is told to stop."
order: 24
checked: 2026-12-28
sources:
  - name: "Kubernetes: Liveness, readiness and startup probes"
    url: https://kubernetes.io/docs/concepts/workloads/pods/probes/
  - name: "Kubernetes: Pod lifecycle"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
  - name: "Kubernetes: Pod termination"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/
  - name: "Docker: Dockerfile reference"
    url: https://docs.docker.com/reference/dockerfile/
  - name: "Docker: Multi-stage builds"
    url: https://docs.docker.com/build/building/multi-stage/
related:
  - backend/node-graceful-shutdown
  - backend/incidents
  - fde/air-gapped-deployment
---

## In brief

A container is your program with its files, started the same way everywhere. A platform such as Kubernetes starts, checks, replaces and stops them. Your code has to answer its questions honestly or deploys will drop requests.

## How it works

Build in one stage and copy only the result into a small final image, so compilers and source stay out of it.

Two checks mean different things. Liveness decides when to restart a container. Readiness decides whether it should receive traffic. A startup probe holds the other two back until a slow app has started. When a pod is stopped it gets a term signal and, by default, 30 seconds to finish. At the same time the platform marks it as not ready in the service's endpoints, so a few requests can still arrive.

Save this as `health.mjs`:

```js
// Ready says "send me traffic". Live says "do not restart me".
export function createHealth({ dependenciesOk }) {
  let started = false;
  let draining = false;
  return {
    start() { started = true; },
    drain() { draining = true; },
    live: () => 200,
    ready: () => (started && !draining && dependenciesOk() ? 200 : 503),
  };
}
```

Save this as `health-check.mjs`:

```js
import { createHealth } from './health.mjs';

let database = true;
const health = createHealth({ dependenciesOk: () => database });
const show = (when) => console.log(when, 'live', health.live(), 'ready', health.ready());
show('starting');
health.start();
show('serving');
database = false;
show('database down');
database = true;
health.drain();
show('stopping');
```

It prints:

```text
starting live 200 ready 503
serving live 200 ready 200
database down live 200 ready 503
stopping live 200 ready 503
```

A database outage makes the pod unready, not dead. Restarting it would not bring the database back. `dependenciesOk` must return true or false, not a promise, so check in the background and store the last result.

## Where it breaks in production

### Liveness that checks a dependency

The database blips and every pod restarts at once, which makes it worse.

### No drain

The process exits on the signal while requests are still arriving. Mark unready, wait a moment, stop taking connections and finish what is running.

### The signal never arrives

A shell script starts your server and keeps the signal to itself. Start the server directly, or use `exec` in the script.

### No limits

One leaking container takes the machine's memory. Set requests and limits from measurements.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Small base image | Less to ship and patch | Harder to debug inside |
| Readiness checks dependencies | Honest routing | All pods may leave at once |
| Long grace period | Long requests finish | Slow deploys |
| Serverless | No servers to run | Cold starts and time limits |

## Interview questions

### Liveness or readiness? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Readiness controls traffic. Liveness controls restarts and should fail only when a restart would help.

**Follow-ups**

- What is a startup probe for?

**Red flags**

- One endpoint for both that checks everything.

</details>

### Users see errors during each deploy. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check that readiness waits until the app can serve, that the process drains on the term signal and that the grace period is longer than the slowest request.

**Follow-ups**

- Why might traffic still arrive after the signal?

**Red flags**

- Deploying at night instead.

</details>

### Should this team move to Kubernetes? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what hurts today, what a managed platform would solve and who will run a cluster. Often a smaller platform is enough. Decide with the operating cost in the comparison.

**Follow-ups**

- What would change your answer?

**Red flags**

- Yes, because large companies use it.

</details>

## Practise

**Exercise.** Add a `failuresNeeded` setting so that readiness turns to 503 only after that many failed dependency checks in a row.

**Expected result.** One failed check keeps the pod ready, three in a row remove it and one success brings it back.
