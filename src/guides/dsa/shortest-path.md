---
title: "Dijkstra: the cheapest route"
description: "Settle the cheapest node first. Predict a greedy mistake, trace the prices, put the lines in order, then write it in your browser."
order: 23
checked: 2026-12-30
lesson: shortest-path
sources:
  - name: "NIST Dictionary of Algorithms: Dijkstra's algorithm"
    url: https://xlinux.nist.gov/dads/HTML/dijkstraalgo.html
  - name: "MDN: Set"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
  - name: "AWS: latency based routing"
    url: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-latency.html
  - name: "NetworkX: A star and its estimate"
    url: https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.shortest_paths.astar.astar_path.html
related:
  - coding/graph-search
  - dsa/heaps
  - dsa/grid-search
---

## In brief

A service chose how to send a request between regions by total delay. It tried every route and kept the cheapest. With a few links that was instant. As links were added, choosing the route took longer than the request. The story is made up.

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

Many of those routes share their later steps, and the code prices them again each time. Price each place once instead, cheapest first.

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

### Why it works

The search always finishes the unfinished node with the lowest price. No cost is below zero, so a route through any dearer node cannot bring that price down. It is final.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Answers when the goal is first reached | `cheapestCost(3, [[0,1,2],[1,2,2],[0,2,9]], 0, 2)` | `4` | `9` |
| Replaces a price instead of keeping the lower | `cheapestCost(3, [[0,2,1],[0,1,1],[1,2,5]], 0, 2)` | `1` | `6` |
| Takes the first unfinished node, not the cheapest | `cheapestCost(4, [[0,3,1],[3,1,1],[1,2,1],[0,1,9]], 0, 2)` | `3` | `10` |
| No stop when the rest cannot be reached | `cheapestCost(2, [[1,0,1]], 0, 1)` | `-1` | `Infinity` |

### What it costs

This version looks at every node to find the next one, so its work grows with the square of the nodes. With a heap it is about (nodes + links) log nodes, which is much better when there are few links.

The counts use nodes that link to the next two. Each number is how many times the search asked whether a node was done or seen.

| Nodes | Cheapest first | Try every path |
|---|---|---|
| 10 | 100 | 142 |
| 20 | 400 | 17,709 |
| 30 | 900 | 2,178,307 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The cost to every node | Do not stop at the goal | `cheapestCost(3, [[0,1,2],[1,2,2],[0,2,9]], 0, 2)` | `[0,2,4]` |
| Links work both ways | Add each link in reverse too | `cheapestCost(2, [[1,0,1]], 0, 1)` | `1` |
| The fewest links, not the lowest cost | Count every link as 1 | `cheapestCost(3, [[0,1,2],[1,2,2],[0,2,9]], 0, 2)` | `1` |

In the list of every cost, a node with no route stays at `Infinity`.

### When to use something else

- Every link costs the same: breadth first search.
- Some costs are below zero: Bellman-Ford.
- A map with positions and one goal: A* with an estimate that never overstates, such as straight line distance when costs are distances.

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

### Link costs change many times a day and routes are cached. How do you keep the answers right? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I start by searching again after a change, because on a small graph that takes very little time. Each cached answer carries the version of the graph in its key, so a change makes old routes stale at once. A search already running uses one snapshot, or it can mix old and new costs. If changes arrive faster than searches finish, I batch them and say how old a route may be. Only when measurements show that searching again is too slow would I look at methods that repair a route.

**Follow-ups**

- Which cached routes does one change really affect?
- How would you test routes when several are equally cheap?

**Red flags**

- Updates costs in place while a search is reading them.
- Caches routes with no way to expire them.

</details>

### Requests must be routed between services in several regions by latency. What would you build, and what would you not? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With a handful of regions the shortest path part is trivial, and a managed latency based router may already do it. The work is elsewhere. Latency is noisy, so I smooth it and switch only when another route is better by a clear margin. Otherwise traffic flaps between them. The fastest route has limited capacity, and moving everyone to it makes it slow. Failures need health checks that act faster than averages do. And data may not be allowed to leave a region, which removes links before any cost is compared.

**Follow-ups**

- How do you stop all clients moving at once?
- What do you do when the measurements stop arriving?

**Red flags**

- Picks a route from one latency sample on each request.
- Ignores the capacity of the cheapest link.

</details>

## Practise

**Exercise.** Write `cheapestCost(count, links, from, to)`. The last test has 40 forks in a row, so trying every route runs out of time.

Then write `timeToReachAll(count, links, from)`: when a change that leaves one node has reached all the others.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same idea routes network traffic and prices a path through a map. A [heap](/guides/dsa/heaps/) makes it fast on a large graph.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### How many introductions away (junior)

friends is a list of [a, b] pairs of names, each a friendship both ways. Return the fewest friendships that lead from one person to another: 0 for the same person, -1 when there is no way.

<details>
<summary>One solution</summary>

```js
function apart(friends, from, to) {
  const near = new Map();
  for (const [a, b] of friends) {
    if (!near.has(a)) near.set(a, []);
    if (!near.has(b)) near.set(b, []);
    near.get(a).push(b);
    near.get(b).push(a);
  }
  const seen = new Set([from]);
  let frontier = [from];
  for (let steps = 0; frontier.length; steps += 1) {
    if (frontier.includes(to)) return steps;
    const next = [];
    for (const person of frontier) {
      for (const other of near.get(person) ?? []) {
        if (!seen.has(other)) {
          seen.add(other);
          next.push(other);
        }
      }
    }
    frontier = next;
  }
  return -1;
}
```

</details>

#### What you can reach in time (mid)

links is a list of [a, b, ms], each usable in both directions, with ms above zero, between nodes numbered 0 to n - 1. Return the nodes whose quickest total from start is at most budget, in rising order, including start itself.

<details>
<summary>One solution</summary>

```js
function within(n, links, start, budget) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, ms] of links) {
    near[a].push([b, ms]);
    near[b].push([a, ms]);
  }
  const best = new Array(n).fill(Infinity);
  best[start] = 0;
  const done = new Array(n).fill(false);
  for (;;) {
    let at = -1;
    for (let i = 0; i < n; i += 1) if (!done[i] && best[i] <= budget && (at < 0 || best[i] < best[at])) at = i;
    if (at < 0) break;
    done[at] = true;
    for (const [to, ms] of near[at]) best[to] = Math.min(best[to], best[at] + ms);
  }
  return done.flatMap((isDone, i) => (isDone ? [i] : []));
}
```

</details>

#### The cheapest trip with few changes (senior)

flights is a list of [from, to, price], one way, between cities numbered 0 to n - 1. Return the lowest total price from start to end using at most k flights, or -1. k is never more than n.

<details>
<summary>One solution</summary>

```js
function cheapest(n, flights, start, end, k) {
  let best = new Array(n).fill(Infinity);
  best[start] = 0;
  // One round for each flight allowed. Each round reads only the round before, so no price uses two.
  for (let used = 0; used < k; used += 1) {
    const next = [...best];
    for (const [from, to, price] of flights) next[to] = Math.min(next[to], best[from] + price);
    best = next;
  }
  return best[end] === Infinity ? -1 : best[end];
}
```

</details>

#### How many cheapest routes are there (senior)

roads is a list of [a, b, cost], each usable in both directions with a whole number cost above zero, between places 0 to n - 1, and at most one road joins any pair. Return how many different routes from start to end have the lowest total cost, or 0 when there is no route.

<details>
<summary>One solution</summary>

```js
function countCheapest(n, roads, start, end) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, cost] of roads) {
    near[a].push([b, cost]);
    near[b].push([a, cost]);
  }
  const best = new Array(n).fill(Infinity);
  const ways = new Array(n).fill(0);
  const done = new Array(n).fill(false);
  best[start] = 0;
  ways[start] = 1;
  for (;;) {
    let at = -1;
    for (let i = 0; i < n; i += 1) if (!done[i] && best[i] < Infinity && (at < 0 || best[i] < best[at])) at = i;
    if (at < 0) return ways[end];
    done[at] = true;
    for (const [to, cost] of near[at]) {
      const total = best[at] + cost;
      // A cheaper way replaces the count. An equal one adds to it.
      if (total < best[to]) {
        best[to] = total;
        ways[to] = ways[at];
      } else if (total === best[to]) ways[to] += ways[at];
    }
  }
}
```

</details>

#### The earliest you can arrive (staff)

trains is a list of [from, departs, to, arrives], with whole number times and arrives after departs. You are at station start at time now and want station end. You can board a train that leaves your first station at now or later. After arriving somewhere you need change units before boarding another. Return the earliest arrival time at end, or -1. If start is end, return now.

<details>
<summary>One solution</summary>

```js
function arrive(trains, start, end, now, change) {
  if (start === end) return now;
  // Trains in order of departure: by the time one leaves, every way of catching it has been seen.
  const ready = new Map([[start, now]]);
  let best = Infinity;
  for (const [from, departs, to, arrives] of [...trains].sort((a, b) => a[1] - b[1])) {
    if (!ready.has(from) || ready.get(from) > departs) continue;
    if (to === end) best = Math.min(best, arrives);
    if (!ready.has(to) || arrives + change < ready.get(to)) ready.set(to, arrives + change);
  }
  return best === Infinity ? -1 : best;
}
```

</details>

</div>
