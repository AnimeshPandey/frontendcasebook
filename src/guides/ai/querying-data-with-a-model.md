---
title: "Let a model query your data"
description: "Text to SQL without leaking other rows: permissions in the database, a guard that can be tricked, row limits, timeouts and checking answers."
order: 33
checked: 2026-12-28
sources:
  - name: "SQLite: compile time authorization"
    url: https://sqlite.org/c3ref/set_authorizer.html
  - name: "PostgreSQL: row security policies"
    url: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
  - name: "OWASP: excessive agency"
    url: https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
related:
  - ai/tool-use
  - ai/prompt-injection
  - backend/authorization-and-multi-tenancy
  - coding/sql-round
  - ai/evals
---

## In brief

A user asks a question in plain words and a model writes the query. The model is not a security boundary: whoever writes the question can steer what it writes. So decide what the query can reach before it runs, in the database itself.

## How it works

- **Prefer fixed tools.** A handful of functions with parameters, such as "orders in a date range", covers many products and leaves nothing to inject.
- **Give the query as little as possible.** A read only identity, or a copy holding only this customer's rows.
- **Let the database enforce it.** PostgreSQL row security limits rows by policy, and denies everything when a table has it on and no policy. Superusers and roles with `BYPASSRLS` skip it, and table owners normally do.
- **Limit the cost.** A statement timeout, a row limit and one statement at a time. The sample has a row limit and no timeout: a heavy query blocks the whole process, so run it where you can kill it.
- **Show the work.** Return the query with the answer, so a person can check it.
- **Measure.** Keep questions with known answers and run them on every change.

Save this as `query.mjs`.

```js
// The model writes SQL. Two ways to keep one customer away from another's rows.
import { DatabaseSync, constants } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`create table orders (id integer primary key, tenant text, total integer);
         insert into orders values (1, 'acme', 500), (2, 'globex', 900), (3, 'acme', 250);
         create view my_orders as select id, total from orders where tenant = 'acme';`);

function run(database, sql, maxRows = 100) {
  try {
    const rows = [];
    for (const row of database.prepare(sql).iterate()) {
      rows.push(Object.values(row).join(':'));
      if (rows.length === maxRows) break;
    }
    return rows.join(' ') || 'no rows';
  } catch (error) {
    return `refused (${error.message})`;
  }
}

// Weak: a guard that lets reads through when they come from the view.
db.setAuthorizer((action, table, column, schema, view) => {
  if (action === constants.SQLITE_SELECT || action === constants.SQLITE_FUNCTION) return constants.SQLITE_OK;
  const viaView = action === constants.SQLITE_READ && (table === 'my_orders' || view === 'my_orders');
  return viaView ? constants.SQLITE_OK : constants.SQLITE_DENY;
});
const trick = 'with my_orders as (select total from orders) select * from my_orders';
console.log('guard, honest:', run(db, 'select id, total from my_orders'));
console.log('guard, direct:', run(db, 'select total from orders'));
console.log('guard, trick: ', run(db, trick));
db.setAuthorizer(null);

// Stronger: a throwaway database that holds only this customer's rows.
function copyFor(tenant) {
  const copy = new DatabaseSync(':memory:');
  copy.exec('create table my_orders (id integer, total integer)');
  const insert = copy.prepare('insert into my_orders values (?, ?)');
  for (const row of db.prepare('select id, total from orders where tenant = ?').all(tenant)) insert.run(row.id, row.total);
  // A copy is not a sandbox by itself: SQL can attach or write files. Allow reads only.
  const reads = [constants.SQLITE_SELECT, constants.SQLITE_READ, constants.SQLITE_FUNCTION];
  copy.setAuthorizer((action) => (reads.includes(action) ? constants.SQLITE_OK : constants.SQLITE_DENY));
  return copy;
}
const copy = copyFor('acme');
console.log('copy, honest: ', run(copy, 'select sum(total) from my_orders'));
console.log('copy, trick:  ', run(copy, trick));
console.log('copy, attach: ', run(copy, "attach 'other.db' as other"));
```

It prints:

```text
guard, honest: 1:500 3:250
guard, direct: refused (access to orders.total is prohibited)
guard, trick:  500 900 250
copy, honest:  750
copy, trick:   refused (no such table: orders)
copy, attach:  refused (not authorized)
```

The third guarded line is the point: a check that trusts a name can be told any name. This needs a Node version with `node:sqlite` and `setAuthorizer`; it was run on Node 24.

## Where it breaks in production

- **A guard built on names.** In the sample, a query names its own subquery after the allowed view and reads everything.
- **A copy with no guard.** SQL can attach other database files or write new ones. Allow only reads.
- **The application's own database user.** It can write and can see every tenant.
- **A plausible wrong answer.** The query runs, joins the wrong column and returns a number nobody checks.
- **Ambiguous words.** "Active customer" means three things. Define terms in the schema notes you give the model.
- **A query that never ends.** One cross join can occupy the database.
- **Data as instructions.** Text stored in a row comes back to the model and may tell it what to do next.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Fixed tools | Safe and testable | Only answers what you planned for |
| Views and database permissions | Flexible inside a clear boundary | Views and grants to maintain |
| Row security | Enforced for every query | Must be tested, and some roles skip it |
| A per request copy | No other customer's rows are in it | Still needs a guard against writes and files, and data is a moment old |

## Interview questions

### Why not ask the model to add the tenant filter itself? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It may forget or be talked out of it. The filter must be applied by code or the database, whatever the query says.

**Follow-ups**

- Where would you apply it?

**Red flags**

- Relying on a system prompt for access control

</details>

### What permissions does the query run with? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A separate role that can only read the few views it needs, with a timeout and a row limit.

**Follow-ups**

- What can a read only role still do wrong?

**Red flags**

- Using the application connection

</details>

### How do you know the answers are right? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A set of questions with expected results, compared by rows, not by query text. Show the query to users and collect corrections.

**Follow-ups**

- Why not compare the SQL?

**Red flags**

- Checking a few by hand once

</details>

### A customer saw another customer's total. What went wrong and what do you change? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The boundary was in the prompt or in a filter the query could route around. Move it into the data the query can reach, add a test with hostile queries, and check logs for other reads.

**Follow-ups**

- Who must be told?

**Red flags**

- Adding a sentence to the prompt

</details>

## Practise

**Exercise.** In `query.mjs`, run `select password_hash from users` against `copy`. Predict the output before you add the line.

**Expected result.** `refused (no such table: users)`. The copy has no users table. The host still needs protecting from the query, which is what the read only guard does.
