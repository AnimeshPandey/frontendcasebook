---
title: "Deleting data and keeping it"
description: "Soft delete, hard delete and retention: uniqueness after deletion, queries that forget the filter, purge jobs, partitions, backups and erasure requests."
order: 53
checked: 2026-12-28
sources:
  - name: "PostgreSQL: partial indexes"
    url: https://www.postgresql.org/docs/current/indexes-partial.html
  - name: "PostgreSQL: table partitioning"
    url: https://www.postgresql.org/docs/current/ddl-partitioning.html
  - name: "GDPR article 17, unofficial copy at gdpr-info.eu"
    url: https://gdpr-info.eu/art-17-gdpr/
related:
  - backend/schema-design
  - backend/audit-logs
  - backend/migrations-without-downtime
  - backend/indexes-and-query-plans
---

## In brief

"Delete" can mean hide it, remove it or forget everything about a person. Say which, because each needs different code, and a hidden row still exists.

## How it works

- **Soft delete** marks a row, so it can be restored. Every read must exclude it.
- **Keep uniqueness for live rows only** with a partial unique index, such as on email where `deleted_at` is null.
- **Put the filter in one place,** a view or a repository, or row security.
- **Purge on a schedule.** Delete what is past its retention period.
- **Drop partitions** for large time based data. Removing a partition is far cheaper than deleting millions of rows.
- **Follow the copies:** search index, caches, analytics, exports, logs and backups.
- **Erasure requests.** The GDPR gives a right to erasure without undue delay in listed cases, with exceptions. Ask legal which apply.

Save this as `deletion.mjs`.

```js
// Soft delete keeps the row. Uniqueness, queries and the purge all have to know that.
const users = [];

function signUp(email, { uniqueAmongLiveOnly }) {
  const taken = users.some((u) => u.email === email && (!uniqueAmongLiveOnly || u.deletedOnDay === null));
  if (taken) return 'email taken';
  users.push({ email, deletedOnDay: null });
  return 'created';
}
const remove = (email, day) => { users.find((u) => u.email === email && u.deletedOnDay === null).deletedOnDay = day; };
const live = () => users.filter((u) => u.deletedOnDay === null);

function purge(today, keepDays) {
  const before = users.length;
  for (let i = users.length - 1; i >= 0; i--) {
    const day = users[i].deletedOnDay;
    if (day !== null && today - day >= keepDays) users.splice(i, 1);
  }
  return before - users.length;
}

console.log(signUp('ana@x.test', { uniqueAmongLiveOnly: false }));
remove('ana@x.test', 0);
console.log('again, unique over all rows: ', signUp('ana@x.test', { uniqueAmongLiveOnly: false }));
console.log('again, unique over live rows:', signUp('ana@x.test', { uniqueAmongLiveOnly: true }));
console.log(`rows stored ${users.length}, rows visible ${live().length}`);
console.log('purged on day 29:', purge(29, 30));
console.log('purged on day 30:', purge(30, 30));
```

It prints:

```text
created
again, unique over all rows:  email taken
again, unique over live rows: created
rows stored 2, rows visible 1
purged on day 29: 0
purged on day 30: 1
```



## Where it breaks in production

- **A query that forgets the filter** shows deleted records.
- **A person cannot sign up again** because their deleted row holds the email.
- **Restore that collides** with a new record.
- **A purge that never ran,** found during an audit.
- **Deleted data returning** from a restored backup or a lagging index.
- **Cascades** that remove far more than expected.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Hard delete | Gone, simple queries | No undo |
| Soft delete | Undo and history | A filter everywhere, data still held |
| Move to an archive table | Live tables stay clean | Two schemas to migrate |
| Encrypt per person and destroy the key | Reaches copies you cannot edit | Key management, and it must be designed early |

## Interview questions

### Would you use soft delete? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It depends on whether undo or history is needed. If so, mark rows, enforce the filter in one layer, use partial unique indexes and purge after a period. If not, delete and record an audit event.

**Follow-ups**

- What breaks with unique constraints?
- Who can restore?

**Red flags**

- A deleted flag with no plan for queries
- Never purging

</details>

### A user asks for their data to be erased. Walk through it. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Verify who is asking, find every place their data lives, apply legal holds and exceptions, delete or anonymise, cover caches and indexes, record that it was done, and make sure a restored backup reapplies the erasure.

**Follow-ups**

- What about logs and backups?
- How do you prove it?

**Red flags**

- Deleting one row
- No list of data stores

</details>

### Deleting old events takes hours and slows the site. What do you change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Partition by time and drop old partitions, or delete in small batches with pauses. Check indexes and vacuum behaviour, and watch replication lag.

**Follow-ups**

- What is the partition key?
- How do you migrate the existing table?

**Red flags**

- One enormous delete at midnight
- Ignoring replicas

</details>

## Practise

**Exercise.** In `deletion.mjs`, change `today - day >= keepDays` to `today - day > keepDays`.

**Expected result.** The last line reports 0 purged on day 30. Retention rules are about boundaries, so say which side a day falls on and test it.
