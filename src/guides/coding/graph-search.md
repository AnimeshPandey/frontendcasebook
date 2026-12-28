---
title: "Coding round: search a graph"
description: "Find what depends on what with breadth first search: reverse edges, a visited set, shortest paths and cycles."
order: 13
checked: 2026-12-28
sources:
  - name: "Python: collections"
    url: https://docs.python.org/3/library/collections.html
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
related:
  - coding/dependency-order
  - backend/incidents
  - backend/timeouts-retries-and-breakers
  - system-design/news-feed
  - coding/sliding-window
---

## In brief

Org charts, dependencies, links and permissions are graphs. Name the nodes and the direction of each edge, then walk outwards from a start, never visiting a node twice. Breadth first search finds paths with the fewest steps.

## How it works

Keep the edges as a list of neighbours for each node. The sample stores who calls whom, then turns it around, because the question is who suffers when something fails.

The queue holds nodes still to expand. The map of paths doubles as the visited set and is filled when a node is added to the queue, so nothing is queued twice. Reading with a moving `head` index avoids removing from the front of an array. Every node and edge is handled once, apart from the cost of copying paths.

Save this as `graph.mjs`.

```js
// Which services are affected when one fails, and by how short a path?
const calls = {
  web: ['api'],
  api: ['auth', 'billing', 'search'],
  billing: ['ledger', 'auth'],
  search: ['index'],
  auth: ['users'],
  worker: ['billing'],
  users: [], ledger: [], index: [],
};

// Turn "calls" around: who depends on each service.
const dependants = {};
for (const [from, list] of Object.entries(calls))
  for (const to of list) (dependants[to] ??= []).push(from);

function affected(start) {
  const path = new Map([[start, [start]]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    for (const next of dependants[queue[head]] ?? []) {
      if (path.has(next)) continue;
      path.set(next, [...path.get(queue[head]), next]);
      queue.push(next);
    }
  }
  path.delete(start);
  return path;
}

for (const [service, path] of affected('users')) console.log(service.padEnd(8), path.join(' < '));
console.log('index affects', [...affected('index').keys()].join(', '));
```

It prints:

```text
auth     users < auth
api      users < auth < api
billing  users < auth < billing
web      users < auth < api < web
worker   users < auth < billing < worker
index affects search, api, web
```



## Where it breaks in production

- **Wrong direction.** You list what the failed service calls, not who calls it.
- **Marking on removal.** A node is queued many times before it is marked.
- **Cycles.** Without a visited set the walk never ends.
- **Deep recursion.** A depth first walk over a long chain can overflow the stack. Use your own stack.
- **Copying whole paths.** Store one parent per node and rebuild the path at the end for large graphs.
- **Stale graph.** The diagram is not the system. Derive edges from traces when you can.

## Trade-offs

| Walk | Gives | Use when |
| --- | --- | --- |
| Breadth first | Fewest steps | Shortest chains, levels |
| Depth first | Simple recursion, finds cycles | Ordering, all paths |
| Dijkstra's method | Cheapest path | Edges have different costs |

Ask whether edges have weights before choosing.

## Interview questions

### Which services are affected if the user service fails (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Reverse the call edges and search from the failed node, keeping the path to each. Then say what the graph leaves out: optional calls with a fallback are not failures.

**Follow-ups**

- How do you show the riskiest first?

**Red flags**

- Following the calls the failed service makes.

</details>

### How do you detect a cycle (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** In a directed graph, walk depth first and mark nodes as in progress or done; meeting one in progress is a cycle. Or order the graph and see whether nodes are left over.

**Follow-ups**

- Why is a visited set alone not enough?

**Red flags**

- Stopping at any node seen before and calling it a cycle.

</details>

### The graph has a hundred million edges. What changes (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It no longer fits one simple process. Store adjacency where it can be read in batches, bound the depth, precompute common answers, and accept slightly stale results with a stated age.

**Follow-ups**

- What do you precompute?

**Red flags**

- The same code on a larger machine, with no estimate.

</details>

## Practise

**Exercise.** Make `users` call `web`, which creates a cycle, and run it again.

**Expected result.** It still ends. The `users` result is unchanged, and the last line grows: `index` now also affects `users`, `auth`, `billing` and `worker`.
