---
title: "Pagination: offset or cursor"
description: "Page large lists without skipping or repeating rows: offset cost, keyset cursors, complete sort orders, totals and what to tell the client."
order: 50
exercise: pagination
checked: 2026-12-28
sources:
  - name: "PostgreSQL: LIMIT and OFFSET"
    url: https://www.postgresql.org/docs/current/queries-limit.html
  - name: "PostgreSQL: row constructor comparison"
    url: https://www.postgresql.org/docs/current/functions-comparisons.html#ROW-WISE-COMPARISON
  - name: "Relay: cursor connections"
    url: https://relay.dev/graphql/connections.htm
related:
  - backend/api-design
  - backend/indexes-and-query-plans
  - backend/api-versioning-and-contracts
---

## In brief

A list endpoint returns a page at a time. Counting from the start with an offset is simple, gets slower the deeper you go and shifts when rows change. A cursor remembers where the last page ended and continues from there.

## How it works

- **Always order.** Without `ORDER BY` the rows you get for a given limit are not predictable.
- **End the order with a unique column,** such as time and then id.
- **Offset** reads and throws away every skipped row.
- **Keyset** asks for rows after the last one: `WHERE (created, id) < ($1, $2)`, with an index on both columns, so the database can start at the right place.
- **Send an opaque cursor,** so clients do not depend on what is inside.
- **Say whether there is more.** Fetch one row beyond the page.
- **Cap the page size** on the server.

Save this as `pages.mjs`.

```js
// Fetch a page of 20 from an index of 100,000 ids, by offset and by cursor, counting rows touched.
const index = Array.from({ length: 100_000 }, (_, i) => i + 1);

function byOffset(offset, size) {
  let touched = 0;
  const page = [];
  for (const id of index) {
    touched++;
    if (touched <= offset) continue;
    page.push(id);
    if (page.length === size) break;
  }
  return { page, touched };
}

// An ordered index finds the place after the cursor by halving.
function byCursor(after, size) {
  let low = 0;
  let high = index.length;
  let touched = 0;
  while (low < high) {
    const mid = (low + high) >> 1;
    touched++;
    if (index[mid] > after) high = mid;
    else low = mid + 1;
  }
  const page = index.slice(low, low + size);
  return { page, touched: touched + page.length };
}

for (const number of [1, 100, 5000]) {
  const offset = (number - 1) * 20;
  const a = byOffset(offset, 20);
  const b = byCursor(offset, 20);
  if (a.page.join() !== b.page.join()) throw new Error('pages differ');
  console.log(`page ${String(number).padEnd(5)} offset touched ${String(a.touched).padEnd(7)} cursor touched ${b.touched}`);
}

index.shift(); // row 1 is deleted while someone is on page 1
console.log('page 2 by offset now starts at', byOffset(20, 20).page[0]);
console.log('page 2 by cursor still starts at', byCursor(20, 20).page[0]);
```

It prints:

```text
page 1     offset touched 20      cursor touched 37
page 100   offset touched 2000    cursor touched 37
page 5000  offset touched 100000  cursor touched 37
page 2 by offset now starts at 22
page 2 by cursor still starts at 21
```



## Where it breaks in production

- **Deep pages that time out,** usually found by a crawler or an export.
- **Rows repeated or missed** when data changes between requests.
- **A sort on a column with ties** and no tiebreak.
- **Sorting by last update,** where rows move while someone reads.
- **A total count on every request** over a huge table.
- **A cursor trusted for access.** It says where to continue, and the query still filters by user.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Offset and page numbers | Jump anywhere | Cost grows with depth, shifting rows |
| Keyset cursor | Steady cost and steady results | Next and previous only |
| Export job | Handles everything once | Not interactive |
| Estimated total | Cheap | Not exact |

## Interview questions

### How would you paginate a feed? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Order by time and id, return a cursor built from the last row, query for rows after it with an index on both, and return whether there is more. Explain why offset would repeat rows as new posts arrive.

**Follow-ups**

- How do you go back?
- What if the sort is by score?

**Red flags**

- Offset with no thought about change
- A cursor on time alone

</details>

### An endpoint is fast on page 1 and times out on page 500. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Offset makes the database produce and discard every earlier row. Check the plan, move to keyset on an indexed order, and give heavy consumers an export.

**Follow-ups**

- What does the plan show?
- How do you migrate clients?

**Red flags**

- Adding a cache for page 500
- Raising the timeout

</details>

### The product wants "page 7 of 312". What do you propose? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what it is for. Often people search or filter instead. If it is needed, keep offset for a bounded depth, show an estimated total and cap the reachable pages, or precompute page boundaries for data that changes rarely.

**Follow-ups**

- What does the count cost?
- Who reaches page 300?

**Red flags**

- Saying it is impossible
- Ignoring the cost

</details>

## Practise

**Exercise.** In `pages.mjs`, change `index[mid] > after` to `index[mid] >= after`.

**Expected result.** Page 1 still prints, then the script stops with "pages differ": the next page starts with the last row already seen.

### Write it in the page

**Page without skipping.** Write `pageAfter(rows, cursor, size)`. Rows are `{ id, created }` with whole numbers, in no particular order. Ids are unique and `size` is at least 1. List them oldest first, and by `id` when two share a time. The cursor is `{ created, id }` of the last row already seen, or `null` to start, and that row may since have been deleted. Return `{ ids, next }`, where `next` is the cursor for the following page, or `null` when nothing is left.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function pageAfter(rows, cursor, size) {
  // After the cursor means a later time, or the same time and a higher id.
  const after = rows
    .filter((row) => !cursor || row.created > cursor.created || (row.created === cursor.created && row.id > cursor.id))
    .sort((a, b) => a.created - b.created || a.id - b.id);
  const page = after.slice(0, size);
  const last = page[page.length - 1];
  return {
    ids: page.map((row) => row.id),
    next: after.length > size ? { created: last.created, id: last.id } : null,
  };
}
```

</details>
