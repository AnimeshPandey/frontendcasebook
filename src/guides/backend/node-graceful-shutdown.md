---
title: Graceful shutdown and deploys without errors
description: What SIGTERM does to a Node server, how to finish requests in progress and the load balancer timeout that causes 502s.
order: 9
checked: 2026-12-27
sources:
  - name: "Kubernetes: Pod termination"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/
  - name: "Node.js 24: HTTP API (server.close, keepAliveTimeout)"
    url: https://nodejs.org/docs/latest-v24.x/api/http.html
  - name: "Node.js Docker image: Best practices"
    url: https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md
  - name: "AWS: Application Load Balancer attributes (connection idle timeout)"
    url: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-load-balancer-attributes.html
related:
  - backend/node-event-loop
  - backend/webhooks-and-outbox
---

## In brief

Every deploy stops a running process. If it stops in the middle of a request, a user sees an error that no code of yours logged. Shutting down well means refusing new work, finishing the work in hand, and leaving before the platform forces you out.

## How it works

The platform sends `SIGTERM`, waits, then sends `SIGKILL`. In Kubernetes the wait is `terminationGracePeriodSeconds`, 30 by default, and the `preStop` hook, if there is one, runs inside it.

At the same time as the pod starts shutting down, the control plane works out whether to take it out of the service's endpoints. These two things happen side by side, so requests can still arrive for a moment after `SIGTERM`. That is why the server below waits before it stops accepting.

With no handler, Node exits on `SIGTERM` and takes its open requests with it. Save this as `server.mjs`:

```js
import http from 'node:http';

const WAIT_BEFORE_CLOSE = Number(process.env.WAIT_BEFORE_CLOSE ?? 5000);
const DEADLINE = Number(process.env.DEADLINE ?? 20000);
let closing = false;

const server = http.createServer((req, res) => {
  if (req.url === '/ready') return res.writeHead(closing ? 503 : 200).end();
  setTimeout(() => {
    if (closing) res.setHeader('connection', 'close');
    res.end('done');
  }, 1000);
});
server.keepAliveTimeout = 65_000; // longer than the load balancer's 60 seconds

process.on('SIGTERM', () => {
  closing = true; // readiness now fails
  setTimeout(() => {
    server.close(() => process.exit(0)); // no new connections; waits for requests in progress
    setTimeout(() => process.exit(1), DEADLINE).unref();
  }, WAIT_BEFORE_CLOSE);
});

server.listen(Number(process.env.PORT ?? 3000), () => console.log('listening'));
```

A test sent a request, sent `SIGTERM` 200 ms later, and compared this server with one that has no handler:

```text
no handler:   in flight -> UND_ERR_SOCKET | readiness after SIGTERM -> ECONNREFUSED | exit SIGTERM
with handler: in flight -> 200 done       | readiness after SIGTERM -> 503          | exit 0
```

Since Node 19, `server.close()` also closes the connections that are idle at that moment. One that is in the middle of a request stays open after its response until the keep-alive timeout, which is why the handler sends `Connection: close` while closing. The deadline covers whatever is left.

The five and twenty second values are a starting point. Their sum has to stay under the platform's grace period.

## Where it breaks in production

### The signal never arrives

Node was not designed to run as PID 1 in a container, where it does not respond to signals the usual way. The Node image's guide suggests Docker's `--init` flag or a small init program. It also warns that `npm start` can swallow signals, so start `node` directly.

### 502s with nothing in your logs

An Application Load Balancer keeps idle connections for 60 seconds by default. Node's `keepAliveTimeout` defaults to 5 seconds. If your server closes a connection just as the balancer sends a request on it, the client gets 502. AWS recommends an application idle timeout longer than the balancer's, which is what the line with 65,000 does.

### Background work dies half done

Closing the HTTP server does nothing for a queue consumer, a timer or a stream you started. Stop taking jobs, then finish or hand back the one in hand. Make jobs safe to run twice, because a hard kill can always happen.

### Long connections

WebSocket and server-sent event connections do not end by themselves. Tell clients to reconnect, close them in small groups so they do not all return at once, and have the client retry with a random delay.

### The database closes first

Close the pool after the last request has finished, not when the signal arrives.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Longer wait before closing | Fewer requests refused during a rollout | Slower deploys |
| Longer deadline | Slow requests finish | A stuck request delays the whole rollout |
| `preStop` sleep instead of a delay in code | Works for any server | Hidden in deployment config, counts against the grace period |
| Force exit early | Predictable deploy time | Some users see errors |

## Interview questions

### What happens to requests when you deploy? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** New instances start and pass readiness, traffic moves to them, and old ones get a termination signal. An old instance should stop taking new work, finish what it has and exit. Without that, requests in progress are cut off.

**Follow-ups**

- How would you prove that a deploy causes no errors?

**Red flags**

- "Kubernetes handles it."

</details>

### A few 502s appear on every deploy. Where do you look? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Whether the process handles `SIGTERM` at all, then whether it receives it given how it is started. Then whether it stops accepting before the endpoints are updated. If 502s also happen between deploys, compare the server's keep-alive timeout with the load balancer's idle timeout.

**Follow-ups**

- What do the balancer's logs add that your application's logs cannot?

**Red flags**

- Adding retries everywhere before knowing the cause, including on requests that are not safe to repeat.

</details>

### Design shutdown for a service holding thousands of WebSockets. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Stop accepting, tell clients to reconnect, and close connections in batches over the grace period, with jittered reconnect delays on the client. Keep session state outside the process so any instance can resume it, and replay what was missed from an offset the client sends. Size the grace period and the rollout step so the remaining instances can absorb the reconnects.

**Follow-ups**

- What breaks if every client reconnects in the same second?

**Red flags**

- Closing all connections at once.

</details>

## Practise

**Exercise.** Run `server.mjs` with `WAIT_BEFORE_CLOSE=2000`. In a second terminal run a loop that requests it every 100 ms and prints the result. Send `SIGTERM` with `kill`, using the process id.

**Expected result.** Every request sent before the close gets `done`. After the close, new requests are refused with a connection error, and none are cut off half way.
