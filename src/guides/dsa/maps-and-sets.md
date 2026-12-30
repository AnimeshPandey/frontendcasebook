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

An orders page shows the customer name on each row. It searched the whole customer list for every order. It was fine in review with 30 of each, and the export for a large account never finished. The story is made up.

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

### Why it works

The slow version searches the customers again for every order. The fast one does that work once: it reads each customer and files the name under the id. After that, each order is a single lookup.

This trades memory for time. The map holds one entry for each customer, and it is worth building only if you look up more than a few times.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Key and value swapped | `namesFor([{"id":1,"customerId":7}], [{"id":7,"name":"Ana"}])` | `["Ana"]` | `[null]` |
| `\|\|` in place of `??` | `namesFor([{"id":1,"customerId":7}], [{"id":7,"name":""}])` | `[""]` | `[null]` |
| A plain object in place of the `Map` | `namesFor([{"id":1,"customerId":"7"}], [{"id":7,"name":"Ana"}])` | `[null]` | `["Ana"]` |
| Looks up the order's own id | `namesFor([{"id":1,"customerId":7}], [{"id":7,"name":"Ana"},{"id":1,"name":"Bo"}])` | `["Ana"]` | `["Bo"]` |

A `Map` keeps the number 7 and the text "7" apart. A plain object turns both into the same key, which hides a type mistake until something else depends on it.

### What it costs

Building the map is one pass over the customers, and answering is one pass over the orders: n plus m steps in place of n times m.

The counts use as many orders as customers. Each number is how many times a customer's id was read.

| Orders and customers | Map | Search for every order |
|---|---|---|
| 1,000 | 1,000 | 500,500 |
| 2,000 | 2,000 | 2,001,000 |
| 4,000 | 4,000 | 8,002,000 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The first name seen when an id repeats | Store only if the id is not there yet | `namesFor([{"id":1,"customerId":7}], [{"id":7,"name":"Ana"},{"id":7,"name":"Bo"}])` | `["Ana"]` |
| Only whether the customer exists | A `Set` of ids | `namesFor([{"id":1,"customerId":7},{"id":2,"customerId":9}], [{"id":7,"name":"Ana"}])` | `[true,false]` |

To group all orders by customer, store a list under each id and push to it. For a key made of two parts, one way is a single string built from both, with a separator that neither part can contain.

### When to use something else

- One lookup: `find` is enough, and building a map costs more.
- You need the keys in sorted order, or the nearest key: a sorted array with binary search, or a balanced tree.
- The data is in a database: join there, with an index, in place of loading both tables into memory.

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

### The customer list is now fetched once and cached in a map for the whole session. What can go wrong? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The map is a copy, and it goes stale: a renamed customer shows the old name and a new one shows as missing. So I need a rule for refreshing it, by age or by a change event, and I would fetch a missing id on demand for new ones. On a server a cache that only grows is a memory leak, so it needs a size limit, and a cache shared between tenants must have the tenant in its key, or one customer's names can appear for another.

**Follow-ups**

- A missing id is requested a thousand times a second. What do you do?
- Two requests refresh the same entry at once. Does it matter?

**Red flags**

- Never says when the cache is refreshed.
- Keys a shared cache by customer id alone across tenants.

</details>

### Join ten million orders to a million customers on one machine that cannot hold the customers in memory. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** If they are in a database, I let it do the join and check the plan. If they are files, I would split both by a hash of the customer id into pieces small enough that one piece of customers fits in memory, then build a map for one piece at a time and stream its orders past it. Pieces can run in parallel. The risk is one customer with a large share of the orders, which does no harm to memory, because the map holds customers, not orders, though that piece will finish last. I would count orders with no customer and report them, not drop them silently.

**Follow-ups**

- Why hash rather than split by id range?
- The job dies halfway. What do you need to restart safely?

**Red flags**

- Loads everything and hopes.
- Sorts on disk without saying why that beats partitioning here.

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

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Count errors by code (junior)

codes lists the status code of each failed request. Return an object whose keys are the codes and whose values are how many times each appears. A code can be a number or any word, including a word that objects already use, such as constructor.

<details>
<summary>One solution</summary>

```js
function countByCode(codes) {
  const counts = new Map();
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
  return Object.fromEntries(counts);
}
```

</details>

#### The first request that repeats (mid)

ids lists request ids in the order they arrived. Return the first id that arrives for a second time, or null when none does.

<details>
<summary>One solution</summary>

```js
function firstRepeat(ids) {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) return id;
    seen.add(id);
  }
  return null;
}
```

</details>

#### Two items that use the voucher exactly (mid)

prices lists items in the order shown, in whole pence, and they are not sorted. Return the positions [i, j], with i before j, of two items that cost exactly voucher together. If there are several, return the pair whose second item comes first, and for that second item the earliest first one. Return null when there is none.

<details>
<summary>One solution</summary>

```js
function spend(prices, voucher) {
  const firstAt = new Map();
  for (let j = 0; j < prices.length; j += 1) {
    const i = firstAt.get(voucher - prices[j]);
    if (i !== undefined) return [i, j];
    if (!firstAt.has(prices[j])) firstAt.set(prices[j], j);
  }
  return null;
}
```

</details>

#### Add, remove and pick at random, all in constant time (senior)

A load balancer keeps a set of healthy servers. Write run(actions), where an action is ["add", name], ["remove", name] or ["pick", draw], and draw is at least 0 and below 1. Keep the names in a list. Adding puts a new name at the end, and adding one already there does nothing. Removing moves the last name into the gap, and removing a name that is not there does nothing. Picking gives the name at position Math.floor(draw * size), or null when the list is empty. Return the results of the picks. No action may search the list.

<details>
<summary>One solution</summary>

```js
function run(actions) {
  const names = [];
  const at = new Map();
  const picks = [];
  for (const [what, value] of actions) {
    if (what === 'add') {
      if (!at.has(value)) at.set(value, names.push(value) - 1);
    } else if (what === 'remove') {
      if (!at.has(value)) continue;
      const gap = at.get(value);
      const last = names.pop();
      if (gap < names.length) {
        names[gap] = last;
        at.set(last, gap);
      }
      at.delete(value);
    } else {
      picks.push(names.length ? names[Math.floor(value * names.length)] : null);
    }
  }
  return picks;
}
```

</details>

#### A store with transactions inside transactions (staff)

Write run(actions) for a key and value store. An action is ["set", key, value], ["delete", key], ["get", key], ["begin"], ["commit"] or ["rollback"]. Transactions nest: rollback undoes everything since the latest open begin, and commit keeps it, as part of the transaction around it. A commit or rollback with nothing open does nothing. Values are never null. Return what each get sees, with null for a missing key. Do not copy the whole store on begin.

<details>
<summary>One solution</summary>

```js
function run(actions) {
  const store = new Map();
  // For each open transaction: what each changed key held before it, or undefined.
  const open = [];
  const out = [];
  const remember = (key) => {
    const undo = open.at(-1);
    if (undo && !undo.has(key)) undo.set(key, store.get(key));
  };
  const put = (key, value) => {
    if (value === undefined) store.delete(key);
    else store.set(key, value);
  };
  for (const [what, key, value] of actions) {
    if (what === 'get') out.push(store.get(key) ?? null);
    else if (what === 'set' || what === 'delete') {
      remember(key);
      put(key, what === 'set' ? value : undefined);
    } else if (what === 'begin') open.push(new Map());
    else if (what === 'rollback') {
      for (const [changed, before] of open.pop() ?? []) put(changed, before);
    } else {
      const done = open.pop();
      const around = open.at(-1);
      // The outer transaction keeps the older memory of a key it already changed.
      if (done && around) for (const [changed, before] of done) if (!around.has(changed)) around.set(changed, before);
    }
  }
  return out;
}
```

</details>

</div>
