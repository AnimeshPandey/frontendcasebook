---
title: "Change data capture"
description: "Keep a search index, cache or warehouse in step with a database, and why polling for new timestamps misses rows that a log reader sees."
order: 44
checked: 2026-12-28
sources:
  - name: "PostgreSQL: logical decoding concepts"
    url: https://www.postgresql.org/docs/current/logicaldecoding-explanation.html
  - name: "Debezium: PostgreSQL connector"
    url: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
related:
  - backend/webhooks-and-outbox
  - backend/queues-and-delivery
  - backend/search
  - backend/replication-and-consistency
  - fde/data-migration
---

## In brief

Other systems need to hear about changes in your database. You can write to both from your application, ask the database again and again, or read the log it already writes. Only the last sees every committed change in order without trusting every writer to behave.

## How it works

- **Polling.** Ask for rows whose `updated_at` is newer than the last one seen.
- **Log reading.** PostgreSQL logical decoding turns the write ahead log into a stream of row changes.
- **Replication slot.** The server's record of how far a consumer has read.
- **Snapshot, then stream.** A new consumer first copies what exists, then follows the changes. Debezium does this.
- **Delivery.** Changes can arrive more than once after a failure, so applying one twice must be safe.

Save this as `capture.mjs`.

```js
// Copy a table elsewhere. `at` is when the change committed.
// `updatedAt` was set when the statement ran, which can be earlier.
const commits = [
  { at: 10, id: 'a', updatedAt: 10 },
  { at: 20, id: 'b', updatedAt: 20 },
  { at: 30, id: 'c', updatedAt: 15 }, // a slow transaction
  { at: 40, id: 'a', deleted: true },
];

const apply = (rows, change) => (change.deleted ? rows.delete(change.id) : rows.set(change.id, change.updatedAt));

function poll(times) {
  const table = new Map();
  const copy = new Map();
  let lastSeen = 0;
  let next = 0;
  for (const now of times) {
    while (next < commits.length && commits[next].at <= now) apply(table, commits[next++]);
    // Ask for rows newer than the newest one we have.
    for (const [id, updatedAt] of table) if (updatedAt > lastSeen) copy.set(id, updatedAt);
    lastSeen = Math.max(lastSeen, ...copy.values());
  }
  return [...copy.keys()].sort().join(' ');
}

function readLog() {
  const copy = new Map();
  for (const change of commits) apply(copy, change);
  return [...copy.keys()].sort().join(' ');
}

console.log(`polling: ${poll([25, 35, 45])}`);
console.log(`reading the log: ${readLog()}`);
```

It prints:

```text
polling: a b
reading the log: b c
```

Polling kept a row that was deleted and never saw the slow one. The log has both facts, in the order they happened.

## Where it breaks in production

- **Deletes.** A deleted row never appears in a query for newer rows.
- **Late commits.** A row stamped before a slow transaction commits can be older than what the poller has already passed.
- **A stopped consumer.** A slot keeps the log it has not read, even with nobody connected, and the disk fills. Alert on lag.
- **Repeats.** A consumer that adds instead of setting counts twice.
- **Schema changes.** A renamed column reaches every consumer. Treat the stream as a contract, or publish events from an outbox.

## Trade-offs

| Way | Gain | Cost |
|---|---|---|
| Write to both from the app | Little to run | One write can fail and leave them apart |
| Poll a timestamp | Plain SQL | Misses deletes and late commits, adds load |
| Read the log | Every committed change, in order | A service to run and a slot to watch |
| Outbox table | Events you designed | Each writer must add them |

## Interview questions

### How would you keep a search index up to date? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Feed it from changes to the database and not from two writes in the request, make each update safe to repeat, and be able to rebuild it from scratch.

**Follow-ups**

- How late may it be?

**Red flags**

- Writing to both and hoping.

</details>

### A polling job loses a few rows a day. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Likely late commits: the timestamp is set before the commit, and the job has already moved past it. Deletes are invisible too. Read the log. An overlap only narrows the gap and does nothing for deletes.

**Follow-ups**

- An overlap of one minute fixes it. Are you done?

**Red flags**

- Polling more often.

</details>

### The database disk is filling since you added capture. What happened? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The consumer stopped or fell behind, so the slot holds the log, or it watches quiet tables while the server writes heavily elsewhere, so its position never moves. Check the slot position, use a heartbeat for quiet tables, and alert on lag. Dropping the slot, or a size limit on it, frees the disk but loses changes and needs a new snapshot.

**Follow-ups**

- You cannot lose any change.

**Red flags**

- Adding disk and moving on.

</details>

### Ten teams want your table's changes. What do you publish? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not the raw table if you want to keep changing it. Publish events with a versioned shape from an outbox or a transforming step, with ownership, ordering per key, replay and a way to start from a snapshot.

**Follow-ups**

- One team wants every column.

**Red flags**

- Giving each its own slot on the primary.

</details>

## Practise

**Exercise.** In `capture.mjs`, poll once at time 45 instead of three times. Predict what polling returns.

**Expected result.** `b c`, the same as the log. A first full read is right. The errors come from catching up in steps.
