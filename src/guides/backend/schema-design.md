---
title: "Schema design: let the database refuse bad data"
description: "Keys, constraints and money types, and why a rule in the database survives code that forgets it."
order: 25
checked: 2026-12-28
sources:
  - name: "PostgreSQL: Constraints"
    url: https://www.postgresql.org/docs/current/ddl-constraints.html
  - name: "PostgreSQL: Numeric types"
    url: https://www.postgresql.org/docs/current/datatype-numeric.html
related:
  - backend/indexes-and-query-plans
  - backend/transactions-and-isolation
  - backend/authorization-and-multi-tenancy
---

## In brief

The schema outlives the code that writes to it. A second service, a script or a retry will one day skip your checks. A rule written into the table still holds.

## How it works

| Tool | What it refuses |
|---|---|
| Primary key | Two rows with the same identity |
| Unique constraint | Two rows with the same business value |
| Foreign key | A reference to a row that does not exist |
| Check | A value that fails a rule, such as a negative amount |
| Not null | A missing value |

Model one fact in one place. Copy a value only when you mean to record what it was then, such as the price on an order line.

Store money as a whole number of the smallest unit, or in an exact decimal type such as `numeric`. Floating point types are inexact.

Save this as `schema.mjs`:

```js
import { DatabaseSync } from 'node:sqlite';

export function createStore() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE customer (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE) STRICT;
    CREATE TABLE payment (
      id INTEGER PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customer(id),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      request_key TEXT NOT NULL UNIQUE
    ) STRICT;`);
  return db;
}

export function attempt(db, sql, ...values) {
  try {
    db.prepare(sql).run(...values);
    return 'stored';
  } catch (error) {
    return error.message.split(':')[0];
  }
}
```

Save this as `schema-check.mjs`:

```js
import { attempt, createStore } from './schema.mjs';

const db = createStore();
const customer = 'INSERT INTO customer (id, email) VALUES (?, ?)';
const payment = 'INSERT INTO payment (customer_id, amount_cents, request_key) VALUES (?, ?, ?)';
console.log(attempt(db, customer, 1, 'a@example.com'));
console.log(attempt(db, payment, 1, 500, 'req-1'));
console.log(attempt(db, payment, 1, 500, 'req-1')); // a retry
console.log(attempt(db, payment, 1, -500, 'req-2'));
console.log(attempt(db, payment, 9, 500, 'req-3')); // no such customer
console.log(attempt(db, payment, 1, 'lots', 'req-4'));
console.log(0.1 + 0.2);
```

It prints:

```text
stored
stored
UNIQUE constraint failed
CHECK constraint failed
FOREIGN KEY constraint failed
cannot store TEXT value in INTEGER column payment.amount_cents
0.30000000000000004
```

This runs on SQLite so you can try it with Node alone. SQLite needs `STRICT` to refuse the wrong type. The same ideas apply in PostgreSQL.

## Where it breaks in production

### Uniqueness checked in code

Two requests both find no row and both insert. A unique constraint is the simplest way to settle the race.

### A foreign key without an index

PostgreSQL does not create an index on the referencing column. Deleting a parent row then scans the child table.

### Everything in one JSON column

Nothing checks the fields and every reader guesses their shape. Give the fields you query their own columns.

### A natural key that changes

An email used as identity changes and every reference must follow. Use a stable id and keep the email unique.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Constraints in the database | Holds for every writer | Harder to change later |
| Normalised tables | One place to update | More joins |
| Copied values | Fast reads, history kept | Copies can drift |
| Random ids | Hard to guess, made anywhere | Bigger and less local than counters |

## Interview questions

### Why add a unique constraint if the code already checks? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The check and the insert are two steps, so two requests can pass the check together. The constraint is enforced at the write.

**Follow-ups**

- What should the second request receive?

**Red flags**

- "Our traffic is low."

</details>

### Model orders, products and prices. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Orders, order lines and products, with the unit price copied onto the line because it records what was charged. Keys and constraints on each relation.

**Follow-ups**

- A product is deleted. What happens to old orders?

**Red flags**

- Reading the current price to show an old order.

</details>

### When would you denormalise? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When a measured read is too slow after indexing, and you can say how the copy is kept right, how stale it may be and how to rebuild it.

**Follow-ups**

- How do you find rows that drifted?

**Red flags**

- Denormalising before measuring.

</details>

## Practise

**Exercise.** Add a `refund` table that references a payment, and make the database refuse a refund of zero or less and a second refund with the same request key.

**Expected result.** Both bad inserts fail with a constraint error. For a duplicate key, your code reads the stored row and answers "already done" only if it matches the request.
