---
title: "Maps and sets: stop searching the same list"
description: "Build an index once, then look each thing up without reading the list again. Predict, trace, order the lines, then write it in your browser."
order: 6
checked: 2026-12-29
lesson: maps-and-sets
sources:
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "MDN: Set"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
related:
  - dsa/which-pattern
  - coding/lru-cache
  - coding/messy-data
---

## In brief

An orders page shows the customer name on each row. It searched the whole customer list for every order. It was fine in review with 30 of each, and the export for a large account never finished.

```js
function namesFor(orders, customers) {
  return orders.map((order) => customers.find((customer) => customer.id === order.customerId)?.name ?? null);
}
```

Each order reads the customer list from the start, so twice the data is four times the work.

Read the customers once into a `Map` from id to name. Each order is then one lookup, however long the list is.

## How it works

A `Map` or `Set` finds a key without reading the other keys, on average. A `Map` holds a value for each key. A `Set` only records that a key was seen.

### Predict

A rewrite keeps the names in a plain object. The customer record has the id 7, a number. The order carries it as the text `'7'`. The old code returned `[null]`. What does this return: `["Ana"]`, `[null]` or `["7"]`?

```js
function namesFor(orders, customers) {
  const byId = {};
  for (const customer of customers) byId[customer.id] = customer.name;
  return orders.map((order) => byId[order.customerId] ?? null);
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `["Ana"]`. The keys of a plain object are text, so the number 7 became `"7"` and now matches. The rewrite changed what the page shows, and no error told anyone. A `Map` keeps the number as a number.

</details>

### Trace it

The ids 5, 9, 2, 9 and 5 arrive in that order. A set holds the ids seen, and a counter counts the repeats. After each id, how many ids are in the set and how many repeats have there been?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next id | Ids in the set | Repeats so far |
|---|---|---|
| 5 | 1 | 0 |
| 9 | 2 | 0 |
| 2 | 3 | 0 |
| 9 | 3 | 1 |
| 5 | 3 | 2 |

</details>

### Read a solution

```js
function namesFor(orders, customers) {
  // Make an index from id to name.
  const byId = new Map();
  // Read the customers once.
  for (const customer of customers) {
    byId.set(customer.id, customer.name);
  }
  // Look each order up.
  return orders.map((order) => byId.get(order.customerId) ?? null);
}
```

`??` gives `null` only when the lookup finds nothing. With `||`, a customer whose name is an empty string would turn into `null` too.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
const byId = new Map();
return orders.map((order) => byId.get(order.customerId) ?? null);
function namesFor(orders, customers) {
}
return orders.map((order) => byId.get(order.id) ?? null);
byId.set(customer.id, customer.name);
const byId = {};
for (const customer of customers) {
```

</div>

## Where it breaks in production

- **Types of keys.** The number 7 and the text "7" are different keys in a `Map`. Make ids one type where data comes in.
- **Objects as keys.** Two objects with the same fields are two keys. Build a text or number key from the fields.
- **Keys that every object has.** In a plain object, `constructor` and `toString` are already there. A `Map` has no keys you did not put in it.
- **Two records with one id.** `set` keeps the last one, while `find` returned the first. Decide which is right and check for duplicates.
- **A map that only grows.** A cache with no limit holds memory for as long as the program runs.

## Trade-offs

| Way | Cost | Extra memory | Use when |
|---|---|---|---|
| `find` inside a loop | Grows with the product of the sizes | None | Both lists are small |
| A map or set | One pass over each | One entry per item | Exact matches, order does not matter for the lookup |
| Sort both and walk them together | The sort dominates | Little, if sorted in place | The data is already sorted or too large for a map |
| Join in the database | Left to the planner | None in your program | The data is already there |

A map answers "is this exact key here?". It cannot answer "what is the nearest one?" or "all between these two".

## Interview questions

### Why is this page slow with many orders? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** `find` runs once for each order and reads the customers from the start each time, so the work grows with orders times customers. I would build a map from id to customer once and look each order up.

**Follow-ups**

- What does the map cost?
- The id might be missing. What do you show?

**Red flags**

- Suggests memoising the render without looking at the nested search.

</details>

### When would you use a plain object rather than a Map? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For a small record with known field names, or data that goes to and from JSON. For keys that come from users or data, a `Map`: it keeps the key's type, has no inherited keys, keeps insertion order and knows its size.

**Follow-ups**

- What order do the keys of an object come out in?
- What happens to a `Map` in `JSON.stringify`?

**Red flags**

- Says they are the same thing.

</details>

### Deduplicate events that arrive for months. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A set in memory grows without end and is lost on restart. I would ask how late a repeat can arrive, keep ids only that long with an expiry, store them where every worker can see them, and make the effect safe to apply twice for anything older.

**Follow-ups**

- How would you size the store?
- Two workers get the same event at once. What then?

**Red flags**

- Keeps every id in the process for ever.

</details>

## Practise

**Exercise.** Write `namesFor` and run the tests. The last one has 100,000 orders, so searching the list for each runs out of time.

Then write `spendByCustomer(orders)`. Each order has a `customerId` and an `amount`. Return one `[customerId, total]` pair for each customer, in the order each first appears.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`repeats(requests, ttl)`. Payment requests are [key, at] pairs, with at in seconds and in rising order. A request is a repeat if one with the same key was accepted less than ttl seconds before it. Every request that is not a repeat is accepted. Return true for each repeat and false for each accepted request. A key may be a number or a string, and 1 and `'1'` are different keys. There can be 200,000 requests.

</div>

The same index joins two lists, drops repeated events, counts things by kind and remembers what a slow call returned.
