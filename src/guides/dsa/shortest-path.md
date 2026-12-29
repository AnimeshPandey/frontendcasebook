---
title: "Dijkstra: the cheapest route"
description: "Settle the cheapest node first. Predict a greedy mistake, trace the prices, put the lines in order, then write it in your browser."
order: 23
checked: 2026-12-29
lesson: shortest-path
sources:
  - name: "NIST Dictionary of Algorithms: Dijkstra's algorithm"
    url: https://xlinux.nist.gov/dads/HTML/dijkstraalgo.html
  - name: "MDN: Set"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
related:
  - coding/graph-search
  - dsa/heaps
  - dsa/grid-search
---

## In brief

A service chose how to send a request between regions by total delay. It tried every route and kept the cheapest. With a few links that was instant. As links were added, choosing the route took longer than the request.

```js
function cheapestCost(count, links, from, to) {
  const next = Array.from({ length: count }, () => []);
  for (const [a, b, cost] of links) next[a].push([b, cost]);
  const seen = new Set();
  const walk = (node) => {
    if (node === to) return 0;
    seen.add(node);
    let best = Infinity;
    for (const [b, cost] of next[node]) {
      if (!seen.has(b)) best = Math.min(best, cost + walk(b));
    }
    seen.delete(node);
    return best;
  };
  const found = walk(from);
  return found === Infinity ? -1 : found;
}
```

Many of those routes share their first steps, and the code prices them again each time. Price each place once instead, cheapest first.

## How it works

Keep the best price known for every node. The start costs 0 and the rest are unknown. Take the cheapest node that is not yet settled, and settle it. No other route can reach it for less, because every other route has to go through a node that already costs at least as much, and no link has a negative cost. Then lower the price of its neighbours.

### Predict

This version always takes the cheapest link from where it stands. Links go from 0 to 1 for 1, from 1 to 2 for 9, and from 0 to 2 for 5. Does it say 0 to 2 costs `5`, `9` or `10`?

```js
function cheapestCost(count, links, from, to) {
  let node = from;
  let total = 0;
  const seen = new Set([from]);
  while (node !== to) {
    const ways = links.filter(([a, b]) => a === node && !seen.has(b)).sort((x, y) => x[2] - y[2]);
    if (!ways.length) return -1;
    const [, b, cost] = ways[0];
    total += cost;
    node = b;
    seen.add(b);
  }
  return total;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It says 10. It takes the link costing 1 and is then stuck with the 9. The direct link costs 5.

</details>

### Trace it

Links: 0 to 1 costs 4, 0 to 2 costs 1, 2 to 1 costs 2, 1 to 3 costs 1, 2 to 3 costs 5, 3 to 4 costs 3. As each node is settled, what does it cost and how many priced nodes are still waiting?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Node settled | Its cost | Priced but not settled |
|---|---|---|
| node 0 | 0 | 2 |
| node 2 | 1 | 2 |
| node 1 | 3 | 1 |
| node 3 | 4 | 1 |
| node 4 | 7 | 0 |

</details>

### Read a solution

```js
function cheapestCost(count, links, from, to) {
  const next = Array.from({ length: count }, () => []);
  for (const [a, b, cost] of links) next[a].push([b, cost]);
  const price = new Array(count).fill(Infinity);
  // Every other node starts at no known price.
  price[from] = 0;
  const done = new Set();
  while (done.size < count) {
    let node = -1;
    for (let i = 0; i < count; i += 1) {
      if (!done.has(i) && (node === -1 || price[i] < price[node])) node = i;
    }
    // Nothing left can be reached.
    if (price[node] === Infinity) break;
    if (node === to) return price[node];
    done.add(node);
    for (const [b, cost] of next[node]) {
      // Is it cheaper through this node?
      price[b] = Math.min(price[b], price[node] + cost);
    }
  }
  return -1;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
if (!done.has(i) && (node === -1 || price[i] < price[node])) node = i;
while (done.size < count) {
const price = new Array(count).fill(Infinity);
function cheapestCost(count, links, from, to) {
}
}
done.add(node);
}
let node = -1;
price[from] = 0;
const next = Array.from({ length: count }, () => []);
if (!done.has(i) && (node === -1 || i < node)) node = i;
}
for (const [b, cost] of next[node]) {
if (price[node] === Infinity) break;
for (let i = 0; i < count; i += 1) {
const done = new Set();
for (const [a, b, cost] of links) next[a].push([b, cost]);
price[b] = Math.min(price[b], cost);
return -1;
price[b] = Math.min(price[b], price[node] + cost);
if (node === to) return price[node];
```

</div>

## Where it breaks in production

- **A negative cost.** With links 0 to 1 for 2, 0 to 2 for 3 and 2 to 1 for -2, this code says 0 to 1 costs 2. It costs 1. Use Bellman-Ford when costs can be negative.
- **A linear search for the cheapest.** Fine for a few hundred nodes. On a road network use a heap.
- **Stale costs.** Delays change. Say how old a price may be before the route is worked out again.
- **The path, not the price.** Keep, for each node, which node lowered its price last, and walk back from the goal.

## Trade-offs

| Way | Handles | Cost |
|---|---|---|
| Breadth-first search | Every link costs the same | Nodes plus links |
| Dijkstra with a list | Costs of zero or more | Nodes squared, plus links |
| Dijkstra with a heap | Costs of zero or more | Grows with links times the logarithm of nodes |
| Bellman-Ford | Negative costs, and finds negative loops | Nodes times links |

## Interview questions

### Find the cheapest route in a network with delays on each link. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Dijkstra: a price per node, a heap of nodes by price, settle the cheapest and relax its links. It is right only because no delay is negative. I would keep the previous node to give the route itself.

**Follow-ups**

- A link can fail while you are running.
- Only the number of hops matters.

**Red flags**

- Takes the cheapest link at each step.
- Cannot say why a settled price is final.

</details>

### Why does it fail with negative costs? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It settles a node on the assumption that any later route to it costs at least as much. A negative link breaks that: a dearer first step can end up cheaper after the discount.

**Follow-ups**

- Give a three node example.
- What would you use instead?

**Red flags**

- Says adding a constant to every link fixes it.

</details>

### Your heap may hold the same node twice. Is that a bug? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No, if stale entries are skipped. Push a new entry when a price drops, and ignore one whose price is higher than the recorded price when it comes out.

**Follow-ups**

- What does this cost?
- How would you lower a price in place?

**Red flags**

- Processes every entry again.

</details>

## Practise

**Exercise.** Write `cheapestCost(count, links, from, to)`. The last test has 40 forks in a row, so trying every route runs out of time.

Then write `timeToReachAll(count, links, from)`: when a change that leaves one node has reached all the others.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all six in the second.

The same idea routes network traffic, picks the quickest chain of builds and prices a path through a map. A [heap](/guides/dsa/heaps/) makes it fast on a large graph.
