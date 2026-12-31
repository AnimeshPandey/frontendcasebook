---
title: "Spanning trees: connect every site for the least, and what that does not give"
description: "Take links cheapest first and skip loops. Predict, trace and write it, then see why the cheapest network has no spare path."
order: 34
checked: 2026-12-31
lesson: spanning-trees
sources:
  - name: "Sedgewick and Wayne: minimum spanning trees"
    url: https://algs4.cs.princeton.edu/43mst/
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "PostgreSQL: sorting rows"
    url: https://www.postgresql.org/docs/current/queries-order.html
related:
  - dsa/union-find
  - dsa/greedy
  - dsa/shortest-path
---

## In brief

A planning tool priced the cabling between buildings on a campus. It grew one network from the first building, and for every new building it looked through every possible link for the cheapest one leading out. It was quick for one campus, and ran for minutes when a city sent in thousands of buildings. The tool and the city are made up.

```js
function cheapestLinks(n, links) {
  const joined = new Set([0]);
  let total = 0;
  while (joined.size < n) {
    let best = null;
    for (const [a, b, cost] of links) {
      if (joined.has(a) !== joined.has(b) && (best === null || cost < best[2])) best = [a, b, cost];
    }
    if (best === null) return -1;
    joined.add(best[0]).add(best[1]);
    total += best[2];
  }
  return total;
}
```

It gives the right price. It reads the whole list of links once for every building, so the work grows with buildings times links.

## How it works

A spanning tree is a set of links that connects every site with no loop. To find a cheapest one, look at the links from cheapest to dearest and take each one that joins two sites not yet connected. To ask "are these already connected?" quickly, keep each site in a group and merge groups as links are taken. That is union-find. The sort happens once, and no list is searched again.

### Predict

This version takes a link when one of its ends has not been used yet. The links are 0 to 1 for 1, 2 to 3 for 1, and 1 to 2 for 5. For four sites, does it return 7, 2 or -1?

```js
function cheapestLinks(n, links) {
  const used = new Set();
  let total = 0;
  for (const [a, b, cost] of [...links].sort((x, y) => x[2] - y[2])) {
    if (!used.has(a) || !used.has(b)) {
      used.add(a).add(b);
      total += cost;
    }
  }
  return total;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns 2. The two cheap links use all four sites, so the link of 5 is refused. But they form two separate pairs. The question to ask is whether the two ends are already connected, and a set of used sites cannot answer it.

</details>

### Trace it

There are four sites. The links are 0 to 1 for 1, 1 to 2 for 2, 0 to 2 for 3, and 2 to 3 for 4. Taking them cheapest first, say what each step considers and what the total is afterwards.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Step | Cost considered | Total so far |
|---|---|---|
| 1 | 1 | 1 |
| 2 | 2 | 3 |
| 3 | 3 | 3 |
| 4 | 4 | 7 |

</details>

### Read a solution

Each site starts in its own group. `find` follows a site to the one that stands for its group, and shortens the path as it goes. A link is taken only when its ends are in different groups.

```js
function cheapestLinks(n, links) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  let total = 0;
  let groups = n;
  for (const [a, b, cost] of [...links].sort((x, y) => x[2] - y[2])) {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) {
      parent[rootA] = rootB;
      total += cost;
      groups -= 1;
    }
  }
  return groups === 1 ? total : -1;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
const rootA = find(a);
const rootB = find(b);
const parent = Array.from({ length: n }, (_, i) => i);
let total = 0;
groups -= 1;
return groups === 1 ? total : -1;
parent[rootA] = rootB;
parent[x] = parent[parent[x]];
x = parent[x];
return total;
let groups = n;
total += cost;
return x;
};
for (const [a, b, cost] of [...links].sort((x, y) => x[2] - y[2])) {
if (rootA !== rootB) {
if (a !== b) {
function cheapestLinks(n, links) {
while (parent[x] !== x) {
const find = (x) => {
}
}
}
}
```

</div>

### Why it works

Split the sites into two sides so that no link taken so far crosses between them. If the links taken so far are part of a cheapest tree, the cheapest crossing link can be added and they are still part of one. When this method takes a link, the group at one end is one side and everything else is the other. Cheaper links have already been taken or lie inside a group, so this link is the cheapest way across. It is safe to take, and it is never taken back.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Links are not sorted | `cheapestLinks(3, [[0,1,4],[1,2,1],[0,2,2]])` | `3` | `5` |
| Sorted by the first site, not the cost | `cheapestLinks(3, [[0,1,4],[1,2,1],[0,2,2]])` | `3` | `6` |
| Compares the sites, not their groups | `cheapestLinks(3, [[0,1,4],[1,2,1],[0,2,2]])` | `3` | `-1` |
| Does not check that one group is left | `cheapestLinks(3, [[0,1,2]])` | `-1` | `2` |
| Joins the sites, not their groups | `cheapestLinks(3, [[0,1,1],[0,2,2],[1,2,3]])` | `3` | `-1` |

### What it costs

The sort takes most of the time: in proportion to the number of links times its logarithm. After it, each link is looked at once.

The sites here stand in one line, each linked to the next. The numbers count how many times a link was read from the list. The comparisons inside the sort are not counted.

| Sites | Sort, then join | Search all links for each site |
|---|---|---|
| 1,000 | 999 | 998,001 |
| 2,000 | 1,999 | 3,996,001 |
| 4,000 | 3,999 | 15,992,001 |

## Where it breaks in production

- **There is no spare path.** A tree has exactly one path between any two sites. Cut any one link and the network is in two pieces.
- **Cheapest to build is not shortest to travel.** Take links 0 to 1, 1 to 2 and 2 to 3 for 2 each, and 0 to 3 for 3. The tree keeps the three links of 2 and drops the direct one, so from 0 to 3 costs 6 along the tree and 3 directly. For routes, use a shortest path search.
- **Ties give different plans.** Two cheapest trees have the same total and may use different links. JavaScript sorting is stable, so the input order decides. A database query with no `ORDER BY` promises no order, so the plan can change between runs with nothing else changed. Break ties by an id.
- **`sort` changes the list it is given.** Sort a copy, as the solution does, or the caller's links come back reordered.
- **Links are taken to work both ways.** If site 0 can send to 1, and 2 can send to 1, this method counts 0 and 2 as connected, though neither can reach the other. One way links need a different method.
- **The answer is only as good as the costs.** An estimate that is off can change which links are chosen. Show which choices are close.

## Trade-offs

| Way | Fits | Watch for |
|---|---|---|
| Sort all links, join with union-find | A list of links | Holding and sorting a very large list |
| Grow one tree with a priority queue | Each site lists its neighbours | More code, and stale entries in the queue |
| Grow one tree with a plain array | Every pair can be linked | Time grows with sites squared |
| Search all links for each site | A handful of sites | Far too slow beyond that |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The most valuable links, not the cheapest | Sort dearest first | `cheapestLinks(3, [[0,1,4],[1,2,1],[0,2,2]])` | `6` |
| Which links to build | Collect the links taken | `cheapestLinks(3, [[0,1,4],[1,2,1],[0,2,2]])` | `[[1,2],[0,2]]` |
| How many separate networks remain | Return the number of groups | `cheapestLinks(4, [[0,1,1],[2,3,1]])` | `2` |

### When to use something else

- The cheapest way from one place to another: a shortest path search.
- The network must survive a cut cable: that is not a tree, and needs spare links chosen for it.
- You only need to know whether things are connected: union-find or a walk, with no sorting.

## Interview questions

### What is a spanning tree, and how many links does it have? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A set of links that connects every site and has no loop. On n sites it has n - 1 links. A cheapest one, often called a minimum spanning tree, has the smallest total cost of all of them.

**Follow-ups**

- What happens when one link is removed?
- Can there be two different cheapest trees?

**Red flags**

- Confuses it with the shortest route between two sites.
- Forgets that some sites may be unreachable.

</details>

### Why is it safe to take the cheapest link first? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Split the sites into any two sides. The cheapest link crossing between them can always be part of a cheapest tree. Add it to a tree that lacks it and it closes a loop, and that loop crosses between the sides a second time. Drop that other crossing link and the tree costs no more than before. The next cheapest link that joins two groups is the cheapest one leaving one of those groups.

**Follow-ups**

- Why does the same greed fail for shortest routes with negative costs?
- What changes if two links cost the same?

**Red flags**

- Says greedy always works.
- Skips a link because its sites were already used, not because they are connected.

</details>

### Would you use Kruskal or Prim here? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Kruskal sorts all links and joins groups with union-find, which is short and fits a list of links. Prim grows one tree and needs the cheapest link leaving it, from a priority queue when each site lists its neighbours, or from a plain array when every pair is linked. For points where any two can be joined, the array form avoids building and sorting every pair.

**Follow-ups**

- A million sites and three million links: which, and why?
- Links arrive one at a time. Do you start again?

**Red flags**

- Searches the whole list of links on every step.
- Cannot say what decides the choice.

</details>

### A team wants to build exactly the network your tree describes. What do you tell them? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It is the least that connects everyone, so one cut cable splits it, and some neighbours are far apart along it. I ask what failure and what delay they can accept, then add links for those, which makes it a different and harder problem than the tree. I also ask how good the costs are, and keep the plan stable when two links tie.

**Follow-ups**

- Which links would you double first?
- The costs are estimates. How would you show what depends on them?

**Red flags**

- Presents the cheapest tree as a finished design.
- Promises it gives the shortest routes too.

</details>

## Practise

**Exercise.** Write `cheapestLinks(n, links)`: sites are numbered 0 to n - 1, each link is `[a, b, cost]` with a cost of zero or more, and you return the least total cost that connects every site, or -1. The last test has 30,000 sites.

Then write `costToFinish(n, links, built)`: some sites are already cabled, `built` lists those pairs, costs are zero or more, and you return the least cost to connect the rest, or -1.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same method, cheapest first and skip what joins nothing new, plans cable, pipe and road layouts and groups points that sit close together.

### Further problems

Five more on the same ideas, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Is this network a tree (junior)

There are n sites, numbered from 0, and links holds [a, b] pairs. Return true when every site is connected and there is no loop. n is at least 1.

<details>
<summary>One solution</summary>

```js
function isTree(n, links) {
  if (links.length !== n - 1) return false;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const [a, b] of links) {
    const rootA = find(a);
    const rootB = find(b);
    // Both ends already in one group: this link closes a loop.
    if (rootA === rootB) return false;
    parent[rootA] = rootB;
  }
  // n - 1 links and no loop can only be one group.
  return true;
}
```

</details>

#### Connect every point on a grid (mid)

points holds [x, y] pairs of whole numbers. A link between two points costs the distance walked along the grid: the difference in x plus the difference in y. Any two points can be linked. Return the least total cost that connects them all. There are at most 1,000 points.

<details>
<summary>One solution</summary>

```js
function connectPoints(points) {
  const cost = points.map(() => Infinity);
  const joined = points.map(() => false);
  cost[0] = 0;
  let total = 0;
  for (let step = 0; step < points.length; step += 1) {
    let best = -1;
    for (let i = 0; i < points.length; i += 1) if (!joined[i] && (best < 0 || cost[i] < cost[best])) best = i;
    joined[best] = true;
    total += cost[best];
    const [x, y] = points[best];
    points.forEach(([px, py], i) => {
      cost[i] = Math.min(cost[i], Math.abs(px - x) + Math.abs(py - y));
    });
  }
  return total;
}
```

</details>

#### Dig a well or lay a pipe (senior)

There are n houses, numbered from 0. House i can dig its own well for wells[i], and pipes holds [a, b, cost] for pipes that could be laid. No cost is below 0. A house has water if it has a well or a pipe path to a house with a well. Return the least total cost to give every house water.

<details>
<summary>One solution</summary>

```js
function waterAll(n, wells, pipes) {
  // Site n stands for the ground water. A well is a link from a house to it.
  const links = [...pipes, ...wells.map((cost, i) => [i, n, cost])];
  const parent = Array.from({ length: n + 1 }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  let total = 0;
  for (const [a, b, cost] of links.sort((x, y) => x[2] - y[2])) {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) {
      parent[rootA] = rootB;
      total += cost;
    }
  }
  return total;
}
```

</details>

#### Split into groups that sit farthest apart (senior)

There are n items, numbered from 0, and distances holds [a, b, distance] for every pair. Split them into k groups so that the closest two items in different groups are as far apart as they can be. Return that distance. k is from 2 to n.

<details>
<summary>One solution</summary>

```js
function widestGap(n, distances, k) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  let groups = n;
  for (const [a, b, distance] of [...distances].sort((x, y) => x[2] - y[2])) {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA === rootB) continue;
    // With k groups left, the next pair from different groups is the gap.
    if (groups === k) return distance;
    parent[rootA] = rootB;
    groups -= 1;
  }
  return -1;
}
```

</details>

#### Is the new offer worth taking (staff)

tree holds the [a, b, cost] links of a cheapest spanning tree on n sites, numbered from 0. A supplier offers one new link [a, b, cost] between two different sites. No cost is below 0. Return how much the total falls if the plan uses it in the best way, or 0 if it saves nothing. There can be 100,000 sites.

<details>
<summary>One solution</summary>

```js
function savingFrom(n, tree, offer) {
  const next = Array.from({ length: n }, () => []);
  for (const [a, b, cost] of tree) {
    next[a].push([b, cost]);
    next[b].push([a, cost]);
  }
  const [from, to, price] = offer;
  // Walk the tree from one end, keeping the dearest link on the way to each site.
  const dearest = Array(n).fill(-1);
  dearest[from] = 0;
  const todo = [from];
  while (todo.length > 0) {
    const site = todo.pop();
    for (const [other, cost] of next[site]) {
      if (dearest[other] >= 0) continue;
      dearest[other] = Math.max(dearest[site], cost);
      todo.push(other);
    }
  }
  return Math.max(0, dearest[to] - price);
}
```

</details>

</div>
