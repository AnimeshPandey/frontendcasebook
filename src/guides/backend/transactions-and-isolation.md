---
title: "Transactions and isolation: two requests at once"
description: "Lost updates, write skew and deadlocks, reproduced with two database sessions, and the fix for each."
order: 3
checked: 2026-12-27
sql: transactions-and-isolation
sources:
  - name: "PostgreSQL documentation, SELECT, the locking clause"
    url: https://www.postgresql.org/docs/current/sql-select.html
  - name: "PostgreSQL documentation, INSERT, the ON CONFLICT clause"
    url: https://www.postgresql.org/docs/current/sql-insert.html
  - name: "SQLite documentation, UPSERT"
    url: https://sqlite.org/lang_upsert.html
  - name: "PostgreSQL documentation, Transaction isolation"
    url: https://www.postgresql.org/docs/current/transaction-iso.html
  - name: "PostgreSQL documentation, Explicit locking"
    url: https://www.postgresql.org/docs/current/explicit-locking.html
cases: [optimistic-lock-version, optimistic-ui-rollback]
related: [backend/idempotency-keys, backend/indexes-and-query-plans]
---

## In brief

A transaction is a group of statements that either all take effect or none do. Isolation is about what one transaction can see of another that is running at the same time.

You have met the problem as two browser tabs saving over each other. On a server it happens thousands of times a day, and the losing write can be money.

## How it works

The letters in ACID stand for atomicity (all or nothing), consistency (constraints hold), isolation and durability (a commit survives a crash). Isolation is the one with settings. PostgreSQL offers three that behave differently:

| Level | What each statement or transaction sees | What can still go wrong |
|---|---|---|
| Read committed (the [default](https://www.postgresql.org/docs/current/transaction-iso.html)) | Each statement sees what was committed before it began | Decisions made on values that have since changed |
| Repeatable read | The whole transaction sees one snapshot | Two transactions each change different rows, based on the same reading. A clash on the same row is rejected |
| Serializable | As if transactions ran one at a time | Some are rejected, and you must run them again |

Run this yourself. You need Node, the `pg` package (`npm install pg`) and a throwaway database: the script drops tables called `account` and `shift`. Save it as `anomalies.mjs`:

```js
import pg from 'pg';

const connect = async () => {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  return client;
};
const [a, b] = [await connect(), await connect()];
const one = async (client, sql) => (await client.query(sql)).rows[0];

await a.query(`
  DROP TABLE IF EXISTS account, shift;
  CREATE TABLE account (id int PRIMARY KEY, balance int NOT NULL);
  CREATE TABLE shift (doctor text PRIMARY KEY, on_call boolean NOT NULL);
`);
const reset = () => a.query(`
  TRUNCATE account, shift;
  INSERT INTO account VALUES (1, 100);
  INSERT INTO shift VALUES ('ana', true), ('ben', true);
`);

// 1. Lost update: read, decide in the app, write. Default level (read committed).
async function spendNaive(client) {
  await client.query('BEGIN');
  const { balance } = await one(client, 'SELECT balance FROM account WHERE id = 1');
  return async () => {
    if (balance >= 80) await client.query('UPDATE account SET balance = $1 WHERE id = 1', [balance - 80]);
    await client.query('COMMIT');
    return balance >= 80 ? 'paid' : 'refused';
  };
}
await reset();
let [finishA, finishB] = [await spendNaive(a), await spendNaive(b)]; // both read 100
console.log('1:', await finishA(), await finishB(), '| balance', (await one(a, 'SELECT balance FROM account')).balance);

// 2. The fix: let the database read and write in one statement.
const spend = async (client) =>
  (await client.query('UPDATE account SET balance = balance - 80 WHERE id = 1 AND balance >= 80')).rowCount ? 'paid' : 'refused';
await reset();
console.log('2:', ...(await Promise.all([spend(a), spend(b)])).sort(), '| balance', (await one(a, 'SELECT balance FROM account')).balance);

// 3 and 4. Write skew: each checks that someone else is on call, then leaves.
async function goOffCall(client, doctor, level) {
  await client.query(`BEGIN ISOLATION LEVEL ${level}`);
  const { n } = await one(client, 'SELECT count(*)::int AS n FROM shift WHERE on_call');
  return async () => {
    try {
      if (n > 1) await client.query('UPDATE shift SET on_call = false WHERE doctor = $1', [doctor]);
      await client.query('COMMIT');
      return 'committed';
    } catch (error) {
      await client.query('ROLLBACK');
      return `error ${error.code}`;
    }
  };
}
for (const [step, level] of [[3, 'REPEATABLE READ'], [4, 'SERIALIZABLE']]) {
  await reset();
  [finishA, finishB] = [await goOffCall(a, 'ana', level), await goOffCall(b, 'ben', level)];
  const results = [await finishA(), await finishB()];
  const { n } = await one(a, 'SELECT count(*)::int AS n FROM shift WHERE on_call');
  console.log(`${step}:`, level.toLowerCase(), '|', results.join(', '), '| on call:', n);
}

// 5. Deadlock: two transactions take the same two rows in opposite order.
await reset();
await a.query("INSERT INTO account VALUES (2, 100)");
const touch = (client, id) => client.query('UPDATE account SET balance = balance WHERE id = $1', [id]);
await a.query('BEGIN');
await b.query('BEGIN');
await touch(a, 1);
await touch(b, 2);
const settled = await Promise.allSettled([touch(a, 2).then(() => a.query('COMMIT')), touch(b, 1).then(() => b.query('COMMIT'))]);
console.log('5:', settled.map((r) => (r.status === 'fulfilled' ? 'committed' : `error ${r.reason.code}`)).sort().join(', '));
await a.query('ROLLBACK');
await b.query('ROLLBACK');

await a.end();
await b.end();
```

`DATABASE_URL=postgres://user@localhost:5432/scratch node anomalies.mjs` prints (PostgreSQL 19.0):

```text
1: paid paid | balance 20
2: paid refused | balance 20
3: repeatable read | committed, committed | on call: 0
4: serializable | committed, error 40001 | on call: 1
5: committed, error 40P01
```

Line 1 paid out 160 from a balance of 100, and only 80 was deducted. Line 3 left nobody on call although each transaction checked first.

## Where it breaks in production

### "We use transactions" and still lose updates

A transaction at the default level does not stop another one from changing what you read. Use one statement with the condition in the `WHERE`, or lock the row first with `SELECT ... FOR UPDATE`, or keep a version column and update only if it has not changed.

### The rule spans several rows

No single row is in conflict when two doctors leave. Either run every transaction that touches the rule at serializable, or lock the rows you based the decision on: `SELECT doctor FROM shift WHERE on_call FOR UPDATE` makes the second transaction wait, and at read committed it then sees only who is still on call. Locks cannot protect rows that do not exist yet, so a rule such as "no overlapping bookings" needs a constraint (PostgreSQL has exclusion constraints), a lock on a parent row that every writer takes first, or serializable.

### Serializable without a retry loop

Error `40001` is normal there, and repeatable read raises it too when two transactions update the same row. The application must [run the whole transaction again](https://www.postgresql.org/docs/current/transaction-iso.html), including the reads, a limited number of times with a little random delay. Do not send emails or call other services inside the transaction, or each retry sends them again.

### Deadlocks

The database notices the cycle and aborts one side with `40P01`. Take locks in a consistent order, keep transactions short and retry the loser.

### A transaction left open

A request that begins a transaction and then waits on a slow API holds its locks and a pool connection. Set `idle_in_transaction_session_timeout`, and do network calls before or after.

## Trade-offs

| Approach | Good when | Weakness |
|---|---|---|
| One conditional statement | The rule fits in one row | Not every rule does |
| `SELECT ... FOR UPDATE` | Contention on known rows | Waiting, and deadlocks if order differs |
| Version column (optimistic) | Conflicts are rare, or a person edits for minutes | The loser must reload and redo |
| Serializable | Rules across rows that are hard to lock | Retries, and more of them under load |

## Interview questions

### What is a transaction for? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** To make several changes succeed or fail together, such as taking money from one account and adding it to another, so a crash in between cannot leave half.

**Follow-ups**

- What happens to the changes if the connection drops before commit?

**Red flags**

- "It makes the queries faster."

</details>

### Two requests buy the last item and both succeed. Fix it. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The code reads stock, checks and writes in separate steps. Do it in one: `UPDATE item SET stock = stock - 1 WHERE id = $1 AND stock > 0` and treat zero rows as sold out. Insert the order in the same transaction. A check constraint `stock >= 0` is a second guard.

**Follow-ups**

- The check needs data from two tables.
- The buyer double-clicks. Is that the same problem?

**Red flags**

- A lock in application memory when there are several servers.
- "Wrap it in a transaction", and nothing more.

</details>

### When would you choose optimistic over pessimistic locking? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Optimistic when conflicts are rare or the edit spans a person's think time, since no lock can be held that long: compare a version on write and return a conflict. Pessimistic when many writers hit the same rows and redoing work is expensive, keeping the locked section short.

**Follow-ups**

- How does this appear in your HTTP API?
- What does the screen do on a conflict?

**Red flags**

- Holding a database lock while a form is open.

</details>

### An invariant spans two services with separate databases. What now? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No local transaction covers both. Ask whether the data should live together. If not, choose an owner for the rule, or a saga with compensating actions and an outbox to publish reliably, and say which intermediate states users can see and how they are reconciled.

**Follow-ups**

- A compensation fails.
- Why not two-phase commit?

**Red flags**

- "A distributed transaction", with no cost or failure mode.

</details>

## Practise

**Exercise.** Add a sixth block to the script: fix the on-call rule at read committed using `FOR UPDATE`, without serializable.

**Expected result.** One doctor leaves and one stays. The second transaction's locking `SELECT` does not return until the first commits, so start it without awaiting it: `const second = b.query(...)`, finish the first, then `await second`. It returns one row, `ben`.

### Write it in the page

Four writes that two requests can reach at once. Each runs in SQLite in your browser. Your statement runs as the requests would, sometimes twice and sometimes after another request got there first, and the table is compared with what the solution leaves. Some answers leave the right rows and are still refused, because they would fail when requests overlap. The first run downloads SQLite, about 1.6 MB before compression. SQLite lets one writer in at a time, so this shows requests taking turns, not overlapping. Each note says what PostgreSQL adds.

**The last seat.** Event 7 has seats left, or it does not. Take one if it does, with one `UPDATE`.

<div class="lesson-step" data-sql="last-seat"></div>

<details>
<summary>A solution for selling the last seat once</summary>

```sql
UPDATE event SET seats = seats - 1 WHERE id = 7 AND seats > 0;
```

The test and the change are one statement. At PostgreSQL's default level, a second writer waits for the first, then checks `WHERE` again against the new row. The number of rows changed tells the application whether it got a seat. Keep the test in that `WHERE`: a subquery reads the count as it was when the statement began, so two buyers can both pass it.

</details>

**Two people, one document.** You loaded document 1 at version 3. Save the title `Launch plan` only if nobody has saved since.

<div class="lesson-step" data-sql="stale-save"></div>

<details>
<summary>A solution for not overwriting a newer save</summary>

```sql
UPDATE doc SET title = 'Launch plan', version = version + 1 WHERE id = 1 AND version = 3;
```

This is optimistic locking. No lock is held while the person types. When no row changes, the API answers that the document moved on, often with status 409 or 412.

</details>

**One name, two sign ups.** Give the handle `sam` to user 9 if it is free. If it is taken, change nothing and raise no error.

<div class="lesson-step" data-sql="claim-a-name"></div>

<details>
<summary>A solution for claiming a name once</summary>

```sql
INSERT INTO handle (name, user_id) VALUES ('sam', 9) ON CONFLICT (name) DO NOTHING;
```

Looking first and inserting second leaves a gap between the two. The unique key already knows the answer, and `ON CONFLICT` turns a clash into nothing happening.

</details>

**One job, one worker.** Mark the oldest queued job as running with one statement, so that the next worker gets the next job.

<div class="lesson-step" data-sql="next-job"></div>

<details>
<summary>A solution for handing each worker its own job</summary>

```sql
UPDATE job SET state = 'running'
WHERE id = (SELECT id FROM job WHERE state = 'queued' ORDER BY id LIMIT 1);
```

This answer is safe in SQLite and **not safe in PostgreSQL**, where two workers can get the same job. Both subqueries choose job 2. The second worker waits for the first, then rechecks only `id = 2`, which still holds. There, lock the row while choosing it, pass over locked rows, and return the id so the worker knows which job it has:

```sql
UPDATE job SET state = 'running'
WHERE id = (SELECT id FROM job WHERE state = 'queued' ORDER BY id
            LIMIT 1 FOR UPDATE SKIP LOCKED)
RETURNING id;
```

</details>
