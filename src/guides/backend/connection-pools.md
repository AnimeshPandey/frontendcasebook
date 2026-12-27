---
title: "Connection pools: why more instances can take the database down"
description: "What a pool is for, how to size it across many processes and what a pooler in transaction mode breaks."
order: 27
checked: 2026-12-28
sources:
  - name: "node-postgres: Pool"
    url: https://node-postgres.com/apis/pool
  - name: "PostgreSQL: Connections and authentication"
    url: https://www.postgresql.org/docs/current/runtime-config-connection.html
  - name: "PgBouncer: Features"
    url: https://www.pgbouncer.org/features.html
related:
  - backend/transactions-and-isolation
  - backend/timeouts-retries-and-breakers
  - backend/node-graceful-shutdown
---

## In brief

Opening a database connection is slow, and the database accepts only so many. A pool keeps a few open and lends them out. The number that matters is the total across every process.

## How it works

PostgreSQL typically allows 100 connections by default. A `node-postgres` pool allows 10 by default. So ten instances of your service can already use all of them.

```text
total = instances x processes per instance x pool size
```

When all connections are lent, callers wait. In `node-postgres` the default wait has no time limit, so set `connectionTimeoutMillis`.

This models the limit only, not the reuse of connections. Save this as `pool.mjs`:

```js
export function createPool({ max, waitMs }) {
  let used = 0;
  const waiting = [];
  function release() {
    const next = waiting.shift();
    if (next) next.grant();
    else used -= 1;
  }
  return async function withConnection(work) {
    if (used < max) used += 1;
    else {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiting.splice(waiting.indexOf(entry), 1);
          reject(new Error('no connection free'));
        }, waitMs);
        const entry = { grant: () => { clearTimeout(timer); resolve(); } };
        waiting.push(entry);
      });
    }
    try {
      return await work();
    } finally {
      release(); // also when the work throws
    }
  };
}
```

Save this as `pool-check.mjs`:

```js
import { createPool } from './pool.mjs';

const run = createPool({ max: 2, waitMs: 40 });
const job = (ms) => () => new Promise((resolve) => setTimeout(resolve, ms, `done in ${ms}`));
const results = await Promise.allSettled([run(job(100)), run(job(100)), run(job(1))]);
console.log(results.map((r) => r.value ?? r.reason.message));
await run(async () => { throw new Error('query failed'); }).catch(() => {});
console.log(await run(job(1)));
```

It prints:

```text
[ 'done in 100', 'done in 100', 'no connection free' ]
done in 1
```

A pooler such as PgBouncer sits in front of the database and shares few server connections among many clients. In transaction mode a client keeps a server connection only for one transaction, so features tied to a session, such as `SET` or `LISTEN`, do not work.

## Where it breaks in production

### Autoscaling

More instances under load mean more connections, and the database refuses them when you need it most.

### A connection held across a slow call

Calling another service inside a transaction keeps the connection idle and the locks held.

### A leak

One code path forgets to release. The pool drains over hours. Always release in `finally`.

### Serverless functions

Each instance has its own pool. Put a pooler between them and the database.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Small pool | Protects the database | Requests wait sooner |
| Large pool | Less waiting at first | Contention inside the database |
| Transaction pooling | Many clients, few connections | No session features |
| Short wait limit | Fails fast | Errors during brief spikes |

## Interview questions

### What does a connection pool do? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It reuses open connections and caps how many exist, so requests skip the setup cost and the database is not flooded.

**Follow-ups**

- What happens when it is empty?

**Red flags**

- Opening a connection per request.

</details>

### Requests time out but the database is idle. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The pool is likely exhausted: a leak, or connections held during slow outside calls. Measure waiting time and connections in use, then fix the holder.

**Follow-ups**

- Would a bigger pool help?

**Red flags**

- Raising `max_connections` first.

</details>

### Size the connections for twenty services. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Start from what the database can run at once, reserve some for people and jobs, give each service a share, put a pooler in front and alert on waiting time.

**Follow-ups**

- What happens during a deploy, when old and new both run?

**Red flags**

- Every service keeps the default.

</details>

## Practise

**Exercise.** Add `stats()` returning how many connections are in use and how many callers wait.

**Expected result.** With two slow jobs and one waiting it reports 2 and 1, and 0 and 0 after all finish.
