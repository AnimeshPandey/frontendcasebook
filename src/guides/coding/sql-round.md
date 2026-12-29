---
title: "The SQL round: eight queries worth knowing cold"
description: "Joins that keep empty rows, latest per group, running totals and the NULL trap, each with data you can run."
order: 2
checked: 2026-12-29
sql: sql-round
sources:
  - name: "SQLite documentation, EXPLAIN QUERY PLAN"
    url: https://sqlite.org/eqp.html
  - name: "SQLite documentation, Window functions"
    url: https://sqlite.org/windowfunctions.html
  - name: "PostgreSQL documentation, Window functions tutorial"
    url: https://www.postgresql.org/docs/current/tutorial-window.html
  - name: "PostgreSQL documentation, Window functions"
    url: https://www.postgresql.org/docs/current/functions-window.html
  - name: "PostgreSQL documentation, Subquery expressions (NOT IN)"
    url: https://www.postgresql.org/docs/current/functions-subquery.html
related: [backend/indexes-and-query-plans, backend/transactions-and-isolation]
---

## In brief

Many backend and forward deployed loops include writing SQL against a small schema while explaining yourself. The questions repeat: combine two tables, group, pick one row per group, and avoid losing rows by accident.

If you use `map`, `filter` and `reduce`, you have the ideas. The new habits are to think in sets and to ask what happens to a row with no match or a `NULL`.

## How it works

A query is easiest to read in the order it is evaluated: `FROM` and joins, then `WHERE`, `GROUP BY`, `HAVING`, window functions, `SELECT`, `ORDER BY`, `LIMIT`. That order explains why `WHERE` cannot use a window function's result.

Before writing, say what one output row represents. Then check ties, empty groups and nulls.

The data, as `shop.sql` (it drops tables called `customer` and `purchase`):

```sql
DROP TABLE IF EXISTS purchase, customer;
CREATE TABLE customer (id int PRIMARY KEY, name text NOT NULL, referred_by int);
CREATE TABLE purchase (id int PRIMARY KEY, customer_id int NOT NULL REFERENCES customer, cents int NOT NULL, bought_on date NOT NULL);
INSERT INTO customer VALUES (1, 'Asha', NULL), (2, 'Bo', 1), (3, 'Chen', 1), (4, 'Dee', NULL);
INSERT INTO purchase VALUES
  (10, 1, 500, '2026-03-01'), (11, 1, 700, '2026-03-05'),
  (12, 2, 900, '2026-03-02'), (13, 2, 900, '2026-03-05'), (14, 2, 100, '2026-03-05'),
  (15, 3, 300, '2026-03-01');
```

### Keep the customers who bought nothing

```sql
-- 1. every customer with their total, including those who bought nothing
SELECT c.name, coalesce(sum(p.cents), 0) AS total
FROM customer c LEFT JOIN purchase p ON p.customer_id = c.id
GROUP BY c.id, c.name ORDER BY total DESC, c.name;
```

```text
name | total
Bo | 1900
Asha | 1200
Chen | 300
Dee | 0
(4 rows)
```

### One row per group

```sql
-- 2. each customer's latest purchase
SELECT DISTINCT ON (customer_id) customer_id, id, cents, bought_on
FROM purchase ORDER BY customer_id, bought_on DESC, id DESC;
```

```text
customer_id | id | cents | bought_on
1 | 11 | 700 | 2026-03-05
2 | 14 | 100 | 2026-03-05
3 | 15 | 300 | 2026-03-01
(3 rows)
```

`DISTINCT ON` is PostgreSQL only. The window version works in most databases:

```sql
-- 3. the same with a window function, which other databases also have
SELECT customer_id, id, cents FROM (
  SELECT *, row_number() OVER (PARTITION BY customer_id ORDER BY bought_on DESC, id DESC) AS n FROM purchase
) ranked WHERE n = 1 ORDER BY customer_id;
```

```text
customer_id | id | cents
1 | 11 | 700
2 | 14 | 100
3 | 15 | 300
(3 rows)
```

The `id` in the ordering matters: two of Bo's purchases share a date, and without a tie-breaker either could come back.

### Running totals and ties

```sql
-- 4. running total by date: the default frame counts ties together
SELECT bought_on, id, cents,
  sum(cents) OVER (ORDER BY bought_on) AS by_default,
  sum(cents) OVER (ORDER BY bought_on, id ROWS UNBOUNDED PRECEDING) AS row_by_row
FROM purchase ORDER BY bought_on, id;
```

```text
bought_on | id | cents | by_default | row_by_row
2026-03-01 | 10 | 500 | 800 | 500
2026-03-01 | 15 | 300 | 800 | 800
2026-03-02 | 12 | 900 | 1700 | 1700
2026-03-05 | 11 | 700 | 3400 | 2400
2026-03-05 | 13 | 900 | 3400 | 3300
2026-03-05 | 14 | 100 | 3400 | 3400
(6 rows)
```

With only `ORDER BY`, the frame includes every row that ties with the current one, so both purchases on 1 March show 800.

## Where it breaks in production

### NOT IN with a NULL returns nothing

```sql
-- 5. who has referred nobody (wrong: returns nothing)
SELECT name FROM customer WHERE id NOT IN (SELECT referred_by FROM customer);
```

```text
name
(0 rows)
```

`referred_by` contains a `NULL`, so for every customer whose id is not in that list, the answer to "is my id not in this list" is [unknown rather than true](https://www.postgresql.org/docs/current/functions-subquery.html), and `WHERE` keeps only true.

```sql
-- 6. who has referred nobody (right)
SELECT name FROM customer c
WHERE NOT EXISTS (SELECT 1 FROM customer r WHERE r.referred_by = c.id) ORDER BY name;
```

```text
name
Bo
Chen
Dee
(3 rows)
```

### A condition on the right table removes the empty rows

```sql
-- 7. filtering the right side in WHERE turns a left join into an inner join
SELECT c.name, count(p.id) AS big
FROM customer c LEFT JOIN purchase p ON p.customer_id = c.id
WHERE p.cents >= 700 GROUP BY c.name ORDER BY c.name;
```

```text
name | big
Asha | 1
Bo | 2
(2 rows)
```

```sql
-- 8. the condition belongs in ON
SELECT c.name, count(p.id) AS big
FROM customer c LEFT JOIN purchase p ON p.customer_id = c.id AND p.cents >= 700
GROUP BY c.name ORDER BY c.name;
```

```text
name | big
Asha | 1
Bo | 2
Chen | 0
Dee | 0
(4 rows)
```

### Joining two one-to-many tables multiplies

Join customers to purchases and to support tickets, then `sum(cents)`, and each purchase is counted once per ticket. Aggregate each side in its own subquery, then join.

### Correct and far too slow

A correlated subquery or a missing index may be fine on six rows. Say what you would check with `EXPLAIN` on real data.

## Trade-offs

| Latest per group with | For | Against |
|---|---|---|
| `DISTINCT ON` | Short | PostgreSQL only |
| `row_number()` | Portable, easy to change to top 3 | Ranks every row unless the planner can stop early |
| A `latest_id` column kept up to date | Reads are trivial | Every write must maintain it |

## Interview questions

### What is the difference between an inner and a left join? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An inner join keeps matching pairs. A left join also keeps left rows with no match, filling the right columns with `NULL`.

**Follow-ups**

- What does `count(*)` give for a customer with no purchases, against `count(p.id)`?

**Red flags**

- Not knowing that a join can return more rows than either table.

</details>

### Find the top three purchases for each customer. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Number the rows per customer with `row_number()` ordered by amount and a tie-breaker, then keep `n <= 3` in an outer query. Ask whether ties should all be kept, in which case use `rank()`.

**Follow-ups**

- `row_number`, `rank` and `dense_rank` on amounts 9, 9, 5.
- Why not filter in `WHERE` directly?

**Red flags**

- `ORDER BY ... LIMIT 3` for the whole table.

</details>

### This report's totals are too high. How do you find out why? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check the grain: count rows against distinct ids after each join, look for a one-to-many that repeats rows, and compare one customer by hand. Fix by aggregating before joining.

**Follow-ups**

- Why is `sum(DISTINCT cents)` not the fix?

**Red flags**

- Adding `DISTINCT` until the number looks right.

</details>

### A customer's data export disagrees with your dashboard. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Agree on the definition first: time zone, when a purchase counts, refunds, late data. Reconcile on one day and one account, find the rows in one set and not the other, then fix the definition in one shared place and add a check that compares the two.

**Follow-ups**

- The customer's number is the one that is wrong.

**Red flags**

- Patching the dashboard query to match their number.

</details>

## Practise

**Exercise.** For each day with a purchase, return the day, that day's total and the change from the previous day with a purchase.

**Expected result.** Three rows: 1 March 800 with no change (`NULL`), 2 March 900 with +100, 5 March 1700 with +800. Group by day first, then use `lag()` over the grouped result.

### Write it in the page

Six exercises on the same tables, run by SQLite in your browser. The first five are also run after more rows are added, so typing the answer in does not pass. The first run downloads SQLite, about 1.6 MB before compression. SQLite is not PostgreSQL: it has no `DISTINCT ON`, and its plans read differently.

**The second purchase.** For each customer with at least two purchases, return their name and the cents of their second one. Order purchases by date and then id, and the rows by name.

<div class="lesson-step" data-sql="second-purchase"></div>

<details>
<summary>A solution for the second purchase</summary>

```sql
SELECT name, cents FROM (
  SELECT c.name, p.cents,
    row_number() OVER (PARTITION BY c.id ORDER BY p.bought_on, p.id) AS n
  FROM customer c JOIN purchase p ON p.customer_id = c.id
) AS numbered
WHERE n = 2
ORDER BY name;
```

</details>

**What referrals brought in.** For each customer who referred someone, return their name and the total cents spent by the people they referred, with 0 when those bought nothing. Two customers can share a name. Order by name, then total.

<div class="lesson-step" data-sql="referrals"></div>

<details>
<summary>A solution for money brought in by referrals</summary>

```sql
SELECT r.name, coalesce(sum(p.cents), 0) AS brought_in
FROM customer r
JOIN customer c ON c.referred_by = r.id
LEFT JOIN purchase p ON p.customer_id = c.id
GROUP BY r.id, r.name
ORDER BY r.name, brought_in;
```

</details>

**Above their usual.** Return the id, customer name and cents of every purchase that is larger than that customer's own average. Order by id.

<div class="lesson-step" data-sql="above-usual"></div>

<details>
<summary>A solution for purchases above the usual</summary>

```sql
SELECT id, name, cents FROM (
  SELECT p.id, c.name, p.cents,
    avg(p.cents) OVER (PARTITION BY p.customer_id) AS usual
  FROM purchase p JOIN customer c ON c.id = p.customer_id
) AS compared
WHERE cents > usual
ORDER BY id;
```

</details>

**The top spender of each day.** For each day with sales, return the day, the name and the total of the customer who spent the most that day. Keep every customer who ties. Order by day, then name.

<div class="lesson-step" data-sql="top-of-the-day"></div>

<details>
<summary>A solution for the top spender of each day</summary>

```sql
SELECT bought_on, name, total FROM (
  SELECT p.bought_on, c.name, sum(p.cents) AS total,
    rank() OVER (PARTITION BY p.bought_on ORDER BY sum(p.cents) DESC) AS place
  FROM purchase p JOIN customer c ON c.id = p.customer_id
  GROUP BY p.bought_on, c.id, c.name
) AS ranked
WHERE place = 1
ORDER BY bought_on, name;
```

</details>

**Taken twice?** For each customer and amount that appears more than once, return the name, the cents, how many times it appears and the lowest purchase id. Order by name, then cents.

<div class="lesson-step" data-sql="taken-twice"></div>

<details>
<summary>A solution for payments taken twice</summary>

```sql
SELECT c.name, p.cents, count(*) AS times, min(p.id) AS first_id
FROM purchase p JOIN customer c ON c.id = p.customer_id
GROUP BY c.id, c.name, p.cents
HAVING count(*) > 1
ORDER BY c.name, p.cents;
```

</details>

**One index.** This query reads the whole table and then sorts: `SELECT id, cents FROM purchase WHERE customer_id = 2 ORDER BY bought_on;`. Create one index so that it does neither.

<div class="lesson-step" data-sql="one-index"></div>

<details>
<summary>A solution for one index for a slow query</summary>

```sql
CREATE INDEX purchase_by_customer ON purchase (customer_id, bought_on);
```

</details>
