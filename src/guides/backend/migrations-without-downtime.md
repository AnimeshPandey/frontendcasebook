---
title: "Migrations without downtime: expand, move, contract"
description: "Change a table while old and new code both run, without a lock that stops every request."
order: 26
checked: 2026-12-28
sources:
  - name: "PostgreSQL: ALTER TABLE"
    url: https://www.postgresql.org/docs/current/sql-altertable.html
  - name: "PostgreSQL: CREATE INDEX"
    url: https://www.postgresql.org/docs/current/sql-createindex.html
  - name: "PostgreSQL: lock_timeout"
    url: https://www.postgresql.org/docs/current/runtime-config-client.html
  - name: "PostgreSQL: pg_blocking_pids and the lock queue"
    url: https://www.postgresql.org/docs/current/functions-info.html
related:
  - backend/schema-design
  - backend/indexes-and-query-plans
  - backend/node-graceful-shutdown
---

## In brief

During a deploy the old and new code run at the same time. A change that only one of them understands breaks the other. So change the schema in steps that both can live with.

## How it works

1. **Expand.** Add the new column or table. Old code ignores it.
2. **Write both.** New code fills the old and the new.
3. **Backfill.** Once every instance writes both, copy old rows across in small batches.
4. **Switch reads.** Read the new shape, still writing both.
5. **Contract.** Once nothing uses the old one, drop it.

In PostgreSQL most forms of `ALTER TABLE` take a lock that blocks everything on the table, so how long it takes matters. Adding a column with a constant default does not rewrite the table. A check or foreign key can be added as `NOT VALID` and validated later under a weaker lock. `CREATE INDEX CONCURRENTLY` allows writes while it builds, but cannot run inside a transaction block.

A statement waiting for a strong lock also holds up others that queue behind it. Set `lock_timeout` so a migration gives up instead of stalling the site. Your script then retries.

A backfill should be safe to stop and start. Save this as `backfill.mjs`:

```js
// Walks rows by id in small batches. Returns how far it got, so a restart can continue.
export function backfill(rows, { after = 0, size = 2, batches = Infinity } = {}) {
  let last = after;
  for (let n = 0; n < batches; n++) {
    const batch = rows.filter((r) => r.id > last).sort((a, b) => a.id - b.id).slice(0, size);
    if (!batch.length) break;
    for (const row of batch) row.fullName ??= `${row.first} ${row.last}`;
    last = batch.at(-1).id;
  }
  return last;
}
```

Save this as `backfill-check.mjs`:

```js
import { backfill } from './backfill.mjs';

const rows = [1, 2, 3, 4, 5].map((id) => ({ id, first: 'Ada', last: `L${id}` }));
rows[3].fullName = 'Written by new code';

const stoppedAt = backfill(rows, { batches: 1 });
console.log('stopped at', stoppedAt, rows.filter((r) => r.fullName).length);
console.log('finished at', backfill(rows, { after: stoppedAt }));
console.log(rows.map((r) => r.fullName).join(' | '));
```

It prints:

```text
stopped at 2 3
finished at 5
Ada L1 | Ada L2 | Ada L3 | Written by new code | Ada L5
```

The backfill never overwrites a value the new code already wrote. In SQL that is a `WHERE full_name IS NULL` in each batch.

## Where it breaks in production

### A rename in one step

The old code asks for a column that is gone. A rename is an add, a copy and a later drop.

### One huge update

It holds row locks for minutes, bloats the table and delays replicas. Batch it and pause between batches.

### A failed concurrent index

It leaves an invalid index behind. Check for it, drop it and build again.

### Contract too early

A rollback brings back code that needs the old column. Wait until you would no longer roll back that far.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Expand and contract | No downtime, easy rollback | Several deploys |
| One migration in a window | Simple | The site stops |
| Database trigger to keep both | Old code needs no change | Hidden behaviour |
| Small batches | Gentle on the database | Slow to finish |

## Interview questions

### How do you rename a column that is in use? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Add the new one, write both, backfill, move reads, stop writing the old one and drop it in a later release.

**Follow-ups**

- At which step can you still roll back?

**Red flags**

- One `ALTER TABLE ... RENAME` during a rolling deploy.

</details>

### A migration that took a second in testing froze production. Why? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Often it waited for a lock behind a long transaction, and new queries queued behind it. Or the statement rewrote or scanned a large table while holding the lock. Set a lock timeout, retry and check for long transactions first.

**Follow-ups**

- How would you see who is blocking whom?

**Red flags**

- Blaming size without checking locks.

</details>

### Make a plan to move a billion rows to a new table. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Dual writes, a resumable backfill with a rate limit tied to replica lag, a comparison of both sides, a staged switch of reads with a way back and a date to remove the old table.

**Follow-ups**

- How do you handle deletes during the copy?

**Red flags**

- No way to verify the copy.

</details>

## Practise

**Exercise.** Change `backfill` so it stops when a `replicaLag()` function returns more than two seconds, and returns where it stopped.

**Expected result.** A lag above the limit ends the run early, and calling it again with that position completes the rest exactly once.
