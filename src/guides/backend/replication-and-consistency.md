---
title: Replicas and reading your own writes
description: "Why a saved change vanishes on refresh, what replication lag and failover can lose and how to choose where a read goes."
order: 19
checked: 2026-12-27
sources:
  - name: "PostgreSQL: Log shipping standby servers"
    url: https://www.postgresql.org/docs/current/warm-standby.html
  - name: "PostgreSQL: Hot standby"
    url: https://www.postgresql.org/docs/current/hot-standby.html
  - name: "PostgreSQL: System administration functions"
    url: https://www.postgresql.org/docs/current/functions-admin.html
  - name: "PostgreSQL: Write ahead log settings"
    url: https://www.postgresql.org/docs/current/runtime-config-wal.html
related:
  - backend/transactions-and-isolation
  - backend/indexes-and-query-plans
---

## In brief

A replica is a copy of the database that follows the primary. It takes reads off the primary and can take over when the primary dies. The copy is behind. Someone who saves a change and reads from the replica can see the old value and think the save failed.

## How it works

PostgreSQL ships its write ahead log to standbys. Streaming replication is asynchronous by default: a commit succeeds on the primary and appears on the standby a little later, typically under a second when the standby keeps up, and longer under load.

To read your own write, read the log position after the commit returns, remember it and use a replica only once it has replayed that far. In PostgreSQL, `pg_current_wal_insert_lsn()` on the primary and `pg_last_wal_replay_lsn()` on the standby give the two positions.

Save this as `cluster.mjs`:

```js
// A primary and a replica that is `lag` milliseconds behind.
export function createCluster(lag) {
  const primary = new Map();
  const replica = new Map();
  const pending = [];
  let position = 0;
  let replayed = 0;
  return {
    write(key, value, now) {
      primary.set(key, value);
      pending.push({ position: ++position, key, value, at: now + lag });
      return position; // keep this in the person's session
    },
    read(key, now, after = 0) {
      while (pending.length && pending[0].at <= now) {
        const change = pending.shift();
        replica.set(change.key, change.value);
        replayed = change.position;
      }
      return replayed >= after ? `${replica.get(key)} (replica)` : `${primary.get(key)} (primary)`;
    },
  };
}
```

Save this as `cluster-check.mjs`:

```js
import { createCluster } from './cluster.mjs';

const db = createCluster(200);
db.write('name', 'Asha', 0);
const mine = db.write('name', 'Asha R', 1000);
console.log('plain read', db.read('name', 1050));
console.log('my read', db.read('name', 1050, mine));
console.log('my read later', db.read('name', 1300, mine));
```

It prints:

```text
plain read Asha (replica)
my read Asha R (primary)
my read later Asha R (replica)
```

The other choices are simpler: send that person's reads to the primary for a few seconds, or make the commit wait. With `synchronous_commit` set to `remote_apply`, a commit waits until the standbys named in `synchronous_standby_names` have replayed it. If that list is empty, it waits for no standby.

## Where it breaks in production

### A failover loses recent commits

With asynchronous replication, transactions not yet shipped are gone when the primary is lost. The amount grows with the lag at that moment. Know the number your product can accept. Before promoting a replica, make sure the old primary cannot still take writes, or two servers will accept them.

### Lag is invisible until users see it

Measure the distance between the positions, not only whether the replica is up.

### A job reads stale data and writes it back

A worker that reads from a replica, computes and writes to the primary can undo a newer change. Read what you will write from the primary, or check a version on write.

### Long queries on a replica are cancelled

Replaying changes can conflict with a running query on a standby, and PostgreSQL may cancel it. Reporting needs its own settings or its own copy.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Read from replicas | Less load on the primary | Stale reads |
| Always read from the primary | Fresh | The primary does everything |
| Asynchronous replication | Fast commits | Recent writes can be lost |
| Synchronous replication | Safer commits | Slower, and waits when a standby is down |
| Cache in front | Fast reads | A second source of staleness |

## Interview questions

### I saved my profile and the old name is still there. Why? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The read may have gone to a replica or a cache that is behind. Check where reads go after a write.

**Follow-ups**

- What can the frontend do without lying?

**Red flags**

- Adding a sleep before reading.

</details>

### When may a read go to a replica? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When slightly old data does no harm, such as a public list. Not for a person's own recent change, a balance used to allow a payment or anything written back.

**Follow-ups**

- How would the code know?

**Red flags**

- All reads to replicas by default.

</details>

### The primary region is lost. What do you tell the business? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** How long until service returns and how much recent data may be missing, as measured in drills. Explain what promotion does, how the old primary is kept from taking writes and how lost writes are found and reconciled.

**Follow-ups**

- What would it cost to lose nothing?

**Red flags**

- Promising no loss with asynchronous replication.

</details>

## Practise

**Exercise.** Change `read` so a replica that is more than a second behind is not used at all.

**Expected result.** With a lag of 2000 and one write at time 0, a read at 500 may use the replica, a read at 1500 uses the primary and a read at 2100 uses the replica again. With a lag of 200, behaviour is unchanged.
