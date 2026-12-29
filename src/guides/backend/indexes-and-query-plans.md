---
title: "Indexes and query plans: why the query is slow"
description: "Read a PostgreSQL plan, choose an index for a query, and know what an index costs, with real plans you can reproduce."
order: 2
checked: 2026-12-29
sql: indexes-and-query-plans
sources:
  - name: "SQLite documentation, EXPLAIN QUERY PLAN"
    url: https://sqlite.org/eqp.html
  - name: "SQLite documentation, Indexes on expressions"
    url: https://sqlite.org/expridx.html
  - name: "SQLite documentation, Partial indexes"
    url: https://sqlite.org/partialindex.html
  - name: "SQLite documentation, Query planning (covering indexes)"
    url: https://sqlite.org/queryplanner.html
  - name: "PostgreSQL documentation, Multicolumn indexes"
    url: https://www.postgresql.org/docs/current/indexes-multicolumn.html
  - name: "PostgreSQL documentation, Using EXPLAIN"
    url: https://www.postgresql.org/docs/current/using-explain.html
  - name: "PostgreSQL documentation, Partial indexes"
    url: https://www.postgresql.org/docs/current/indexes-partial.html
  - name: "PostgreSQL documentation, Index-only scans"
    url: https://www.postgresql.org/docs/current/indexes-index-only-scans.html
  - name: "PostgreSQL documentation, CREATE INDEX"
    url: https://www.postgresql.org/docs/current/sql-createindex.html
  - name: "PostgreSQL 18 release notes (skip scan)"
    url: https://www.postgresql.org/docs/release/18.0/
cases: [pagination-cursor]
book: [47-api-styles-and-bff]
---

## In brief

An index is a second copy of some columns, kept sorted, with a pointer back to each row. It lets the database go to the rows it needs instead of reading all of them. You pay for it on every write and in disk space.

You already know the idea from a `Map` keyed by id. The difference is that a B-tree, the default kind, keeps its keys in order, so it can also answer ranges and "the newest twenty".

## How it works

The planner looks at a query, estimates the cost of several ways to run it and picks one. `EXPLAIN` shows the choice. `EXPLAIN (ANALYZE, BUFFERS)` runs the query and reports what happened: rows actually produced and pages touched. Since it runs the query, wrap a write in a transaction you roll back.

Set up 200,000 orders. Save as `orders.sql` and run it with `psql -f orders.sql` against a throwaway database:

```sql
DROP TABLE IF EXISTS orders;
CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL,
  status      text NOT NULL,
  total_cents int NOT NULL,
  created_at  timestamptz NOT NULL
);
-- 200,000 orders over 2,000 customers; 1 in 100 is still open.
INSERT INTO orders (customer_id, status, total_cents, created_at)
SELECT (i * 7919) % 2000,
       CASE WHEN i % 100 = 0 THEN 'open' ELSE 'done' END,
       (i * 31) % 10000,
       timestamptz '2026-01-01 00:00+00' + i * interval '1 minute'
FROM generate_series(1, 200000) AS i;
VACUUM (ANALYZE) orders;
```

The plans below came from PostgreSQL 19.0. Planning lines and buffer details that do not matter here are left out; your page counts will be close, not identical. Start with "a customer's latest twenty orders":

```sql
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT id, total_cents FROM orders
WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 20;
```

```text
Limit (actual rows=20.00 loops=1)
  ->  Gather Merge
        ->  Sort (Sort Key: created_at DESC)
              ->  Parallel Seq Scan on orders
                    Filter: (customer_id = 42)
                    Rows Removed by Filter: 99950   (per worker, 2 loops)
  Buffers: about 1,500 pages
```

It read the whole table, threw away all but 100 rows and sorted them. Now add an index whose order matches the question:

```sql
CREATE INDEX orders_customer_created ON orders (customer_id, created_at DESC);
```

```text
Limit (actual rows=20.00 loops=1)
  ->  Index Scan using orders_customer_created on orders (actual rows=20.00 loops=1)
        Index Cond: (customer_id = 42)
  Buffers: about 23 pages
```

No sort, and it stopped after twenty rows.

### Column order

Put columns you test for equality first, then the column you range over or sort by. An index on `(a, b)` works best when the query constrains `a`.

It is not useless without `a`. PostgreSQL 18 added **skip scan**, which tries each value of the first column in turn. It pays off when that column has few values. With an index on `(status, created_at)`, a query on `created_at` alone used it:

```sql
CREATE INDEX orders_status_created ON orders (status, created_at);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT id FROM orders WHERE created_at = timestamptz '2026-02-01 00:00+00';
```

```text
Index Scan using orders_status_created on orders
  Index Cond: (created_at = '2026-02-01 ...')
  Index Searches: 5
```

Drop that index and the same query reads the whole table, although `orders_customer_created` also contains `created_at`: skipping through 2,000 customers was not worth it.

## Where it breaks in production

### A function hides the column

`WHERE customer_id + 0 = 42` cannot use an index on `customer_id`, and neither can `WHERE lower(email) = $1` use an index on `email`. Compare the bare column, or index the expression: `CREATE INDEX ON users (lower(email))`.

### The rows you want are rare

One order in a hundred is open. A [partial index](https://www.postgresql.org/docs/current/indexes-partial.html) holds only those, so it stays small and cheap to maintain. The planner must be able to see that your query matches the condition, so write `status = 'open'` in the query. A parameter (`status = $1`) may not use it:

```sql
CREATE INDEX orders_open ON orders (created_at) WHERE status = 'open';
```

### Building the index blocks writes

A plain `CREATE INDEX` locks out inserts, updates and deletes until it finishes. On a live table use [`CREATE INDEX CONCURRENTLY`](https://www.postgresql.org/docs/current/sql-createindex.html). It is slower, cannot run inside a transaction, and if it fails it leaves an invalid index that you must drop.

### The planner is guessing from old statistics

A plan that estimates 10 rows and finds 100,000 will choose badly. Compare estimated and actual rows (leave `COSTS` on), and check that `ANALYZE` has run since the data changed shape.

### An index nobody uses

Each one slows writes. Check usage in `pg_stat_user_indexes` over a full business cycle before dropping one, and remember that replicas keep their own counts. Never drop a unique index for having few scans: it enforces a rule.

## Trade-offs

| Choice | Helps | Costs |
|---|---|---|
| B-tree on the filter and sort columns | Equality, ranges, ordering | A write for every indexed row |
| Partial index | A rare subset | Only queries whose condition matches can use it |
| Covering index (`INCLUDE`) | Can answer from the index alone | Larger index; table pages still [visited unless marked all visible](https://www.postgresql.org/docs/current/indexes-index-only-scans.html) |
| No index, sequential scan | Small tables, or most rows wanted | Grows with the table |

## Interview questions

### What does an index do, and why not index every column? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It keeps selected columns sorted with pointers to rows, so lookups avoid reading the whole table. Inserts and many updates must add entries to every index, deletes leave entries for vacuum to clean up, and indexes use disk and memory.

**Follow-ups**

- When is reading the whole table the better plan?
- Is a foreign key column indexed automatically?

**Red flags**

- "Indexes make the database faster", with no cost.

</details>

### This endpoint got slow as the table grew. Walk me through it. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find the actual query and its parameters, run `EXPLAIN (ANALYZE, BUFFERS)` on realistic data, look for a sequential scan, a sort, rows removed by filter and wrong estimates. Propose an index that matches the filter and order, check the plan again, and create it concurrently.

**Follow-ups**

- The plan is good on your laptop and bad in production.
- The endpoint runs one query per item in a list. What is that called?

**Red flags**

- Adding an index on each column in the `WHERE` clause without looking at a plan.

</details>

### Design the indexes for a list filtered by tenant and status, newest first, with "load more". (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** `(tenant_id, status, created_at DESC, id DESC)`, and page by the last row seen: `WHERE (created_at, id) < ($1, $2)`. The unique `id` breaks ties. If status is optional, weigh a second index against the planner's other options, and measure.

**Follow-ups**

- Why does `OFFSET 100000` get slow?
- One tenant has half the rows.

**Red flags**

- Paging by `created_at` alone when two rows can share it.

</details>

### How do you keep query performance from degrading across many teams? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Make it visible (slow query log and per-query statistics), set latency budgets per endpoint, review migrations for locking and index changes, test plans on production-sized data, set statement timeouts, and give ownership of each table to one team.

**Follow-ups**

- A migration locked a table for ten minutes. What changes?

**Red flags**

- A rule that every foreign key and filter gets an index, applied without measuring.

</details>

## Practise

**Exercise.** Using the table above, make `SELECT sum(total_cents) FROM orders WHERE customer_id = 42` run without reading table pages.

**Expected result.** `EXPLAIN (ANALYZE, BUFFERS)` shows `Index Only Scan` with `Heap Fetches: 0`. You need an index that includes `total_cents`, and a table that has been vacuumed since its last change.

### Write it in the page

Four indexes to create, judged from the plan that SQLite prints in your browser. The first run downloads SQLite, about 1.6 MB before compression. SQLite says `SEARCH` where an index is used to find rows and `SCAN` where all of something is read. PostgreSQL words its plans differently and may choose differently, and it can also add columns to an index with `INCLUDE`.

**Case blind login.** `SELECT id FROM account WHERE lower(email) = 'asha@example.com';` reads every account, even with an index on `email`. Make it search.

<div class="lesson-step" data-sql="lowered-email"></div>

<details>
<summary>A solution for a function around the column</summary>

```sql
CREATE INDEX account_by_lowered_email ON account (lower(email));
```

</details>

**Never touch the table.** For `SELECT opened_on, title FROM ticket WHERE account_id = 7 ORDER BY opened_on;` make the index answer the whole query, with no sort.

<div class="lesson-step" data-sql="from-the-index"></div>

<details>
<summary>A solution for answering from the index alone</summary>

```sql
CREATE INDEX ticket_for_list ON ticket (account_id, opened_on, title);
```

</details>

**Only the open ones.** One ticket in a hundred is open. Create an index that holds only those rows, searches them by date and serves `SELECT id FROM ticket WHERE status = 'open' AND opened_on < '2026-03-01';`.

<div class="lesson-step" data-sql="only-open"></div>

<details>
<summary>A solution for indexing only the rare rows</summary>

```sql
CREATE INDEX open_tickets ON ticket (opened_on) WHERE status = 'open';
```

</details>

**Use all three conditions.** For `SELECT title FROM ticket WHERE status = 'open' AND account_id = 7 AND opened_on >= '2026-01-01';` create an index where the plan lists all three conditions in its search.

<div class="lesson-step" data-sql="column-order"></div>

<details>
<summary>A solution for the order of the columns</summary>

```sql
CREATE INDEX ticket_by_account_status_date ON ticket (account_id, status, opened_on);
```

</details>
